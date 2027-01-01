import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { UserRole } from '@/modules/auth/types/auth.types'

const STATIC_SEO_PATHS = new Set([
  '/robots.txt',
  '/sitemap.xml',
  '/manifest.webmanifest',
  '/opengraph-image',
  '/twitter-image',
])

const PUBLIC_PASSTHROUGH_EXACT = new Set([
  '/',
  '/contact',
  '/privacy',
  '/terms',
])

function isPublicMarketingOrSeoPath(pathname: string): boolean {
  return (
    PUBLIC_PASSTHROUGH_EXACT.has(pathname) ||
    pathname === '/help' ||
    pathname.startsWith('/help/')
  )
}

function isMaintenanceExemptPath(pathname: string): boolean {
  return (
    pathname === '/maintenance' ||
    pathname === '/login' ||
    pathname.startsWith('/login/') ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/verify-email') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/forgot-password')
  )
}

async function isMaintenanceModeEnabled(
  supabase: ReturnType<typeof createServerClient>
): Promise<boolean> {
  try {
    const query = supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'maintenance')
    const result =
      typeof query?.maybeSingle === 'function'
        ? await query.maybeSingle()
        : undefined
    const value = result?.data?.value
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return false
    }
    return (value as Record<string, unknown>).enabled === true
  } catch {
    return false
  }
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const pathname = request.nextUrl.pathname

  if (STATIC_SEO_PATHS.has(pathname)) {
    return supabaseResponse
  }

  // Defensive Check: Avoid throwing a 500 error if environment variables are not set (e.g. in Vercel)
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    console.warn("Supabase environment variables are missing! Bypassing session update.");
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Helper to construct redirect responses while preserving updated cookies
  const redirectWithCookies = (url: URL | string) => {
    const redirectResponse = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie)
    })
    return redirectResponse
  }

  const maintenanceExempt = isMaintenanceExemptPath(pathname)
  const maintenanceActive = maintenanceExempt
    ? false
    : await isMaintenanceModeEnabled(supabase)

  // Skip Supabase Auth round-trip for anonymous visitors and crawlers on public SEO/marketing routes
  const hasSupabaseSessionCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'))

  if (isPublicMarketingOrSeoPath(pathname) && !hasSupabaseSessionCookie) {
    if (maintenanceActive) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Plataforma en mantenimiento.' },
          { status: 503 }
        )
      }
      const url = request.nextUrl.clone()
      url.pathname = '/maintenance'
      url.search = ''
      return redirectWithCookies(url)
    }
    return supabaseResponse
  }

  // E2E mock mode for automated UI consistency / styling tests
  const isE2EMock =
    process.env.NODE_ENV !== 'production' &&
    (request.cookies.get('e2e-mock-role')?.value === 'company' ||
      process.env.E2E_MOCK_AUTH === 'true')

  if (isE2EMock) {
    const pathname = request.nextUrl.pathname
    if (pathname === '/login' || pathname === '/register') {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard/company'
      return redirectWithCookies(url)
    }
    return supabaseResponse
  }

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Safe pass-through routes to avoid infinite redirect loops
  const isExemptRoute =
    pathname.startsWith('/verify-email') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/auth/callback')

  if (isExemptRoute) {
    return supabaseResponse
  }

  // 1. Unauthenticated users trying to access protected or candidate/company routes
  const isProtectedRoute =
    pathname === '/ops' ||
    pathname.startsWith('/ops/') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/candidate' ||
    pathname.startsWith('/candidate/') ||
    pathname === '/company' ||
    pathname.startsWith('/company/') ||
    pathname === '/onboarding' ||
    pathname.startsWith('/onboarding/')

  if (!user) {
    const isOpsRoute = pathname === '/ops' || pathname.startsWith('/ops/')
    if (isOpsRoute) {
      const redirectTarget = pathname + request.nextUrl.search
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('redirectTo', redirectTarget)
      return redirectWithCookies(url)
    }

    if (maintenanceActive) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Plataforma en mantenimiento.' },
          { status: 503 }
        )
      }
      const url = request.nextUrl.clone()
      url.pathname = '/maintenance'
      url.search = ''
      return redirectWithCookies(url)
    }

    if (isProtectedRoute) {
      const redirectTarget = pathname + request.nextUrl.search
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('redirectTo', redirectTarget)
      return redirectWithCookies(url)
    }

    return supabaseResponse
  }

  // 2. Authenticated users: fetch role strictly from database profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  // Strict role resolution: only allow 'admin' if verified in database profile
  let role: UserRole = 'candidate'
  if (profile?.role) {
    role = profile.role as UserRole
  } else {
    // If profile is not yet created, only allow 'company' from metadata, never 'admin'
    const metaRole = user.user_metadata?.role
    if (metaRole === 'company') {
      role = 'company'
    }
  }

  const roleDashboard =
    role === 'admin'
      ? '/ops'
      : role === 'company'
      ? '/dashboard/company'
      : '/dashboard/candidate'

  // Maintenance gate: admins always bypass so they can manage and disable maintenance
  if (maintenanceActive && role !== 'admin') {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Plataforma en mantenimiento.' },
        { status: 503 }
      )
    }
    const url = request.nextUrl.clone()
    url.pathname = '/maintenance'
    url.search = ''
    return redirectWithCookies(url)
  }

  // 3. Authenticated users trying to access public auth pages
  const isCandidateOnboardingStep =
    role === 'candidate' &&
    (pathname.startsWith('/register/candidate/ine') ||
      pathname.startsWith('/register/candidate/review') ||
      pathname.startsWith('/register/candidate/address') ||
      pathname.startsWith('/register/candidate/complete'))

  const isPublicAuthPage =
    !isCandidateOnboardingStep &&
    (pathname === '/login' ||
      pathname.startsWith('/login/') ||
      pathname === '/register' ||
      pathname.startsWith('/register/') ||
      pathname === '/forgot-password' ||
      pathname.startsWith('/forgot-password/'))

  if (isPublicAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = roleDashboard
    url.search = ''
    return redirectWithCookies(url)
  }

  // 4. Redirect legacy /account routes to the active role's dashboard settings
  if (pathname === '/account' || pathname.startsWith('/account/')) {
    const url = request.nextUrl.clone()
    url.pathname = `${roleDashboard}/settings`
    url.search = ''
    return redirectWithCookies(url)
  }

  // 5. Role-based access control for dashboard routes
  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    const url = request.nextUrl.clone()
    url.pathname = roleDashboard
    return redirectWithCookies(url)
  }

  if (
    (pathname === '/ops' ||
      pathname.startsWith('/ops/') ||
      pathname.startsWith('/dashboard/admin')) &&
    role !== 'admin'
  ) {
    const url = request.nextUrl.clone()
    url.pathname = roleDashboard
    return redirectWithCookies(url)
  }

  if (
    pathname.startsWith('/dashboard/company') &&
    role !== 'company' &&
    role !== 'admin'
  ) {
    // Permite acceso multiempresa a usuarios invitados en company_members (p. ej. recruiter/admin)
    // sin penalizar otras rutas ni interferir con owners legacy o impersonación de admin.
    const membershipQuery = supabase
      .from('company_members')
      .select('company_id')
      .eq('user_id', user.id)
    const { data: membership } = await (typeof membershipQuery.limit === 'function'
      ? membershipQuery.limit(1).maybeSingle()
      : membershipQuery.maybeSingle())

    if (!membership?.company_id) {
      const url = request.nextUrl.clone()
      url.pathname = roleDashboard
      return redirectWithCookies(url)
    }
  }

  if (
    pathname.startsWith('/dashboard/candidate') &&
    role !== 'candidate' &&
    role !== 'admin'
  ) {
    const url = request.nextUrl.clone()
    url.pathname = roleDashboard
    return redirectWithCookies(url)
  }

  return supabaseResponse
}
