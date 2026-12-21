export default function CheckinLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <div className="w-full max-w-md space-y-4 animate-pulse" aria-busy="true">
        <div className="mx-auto h-6 w-44 rounded-full bg-slate-800" />
        <div className="h-64 rounded-3xl bg-slate-900 border border-slate-800" />
      </div>
    </main>
  );
}
