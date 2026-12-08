export default function AppLoadingScreen() {
  return (
    <div className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
      <div className="flex flex-col items-center gap-5">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white shadow-lg shadow-blue-600/20">
          S
        </div>
        <h1 className="text-2xl font-bold tracking-tight">SmartBiz AI</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Preparing your business workspace...</p>
        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-blue-100 dark:bg-slate-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-600" />
        </div>
      </div>
    </div>
  )
}
