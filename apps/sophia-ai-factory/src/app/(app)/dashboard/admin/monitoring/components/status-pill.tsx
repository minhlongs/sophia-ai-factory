export function StatusPill({ ok, isVi = false }: { ok: boolean; isVi?: boolean }) {
  const label = ok
    ? isVi
      ? 'Đã cấu hình'
      : 'Configured'
    : isVi
      ? 'Chưa cấu hình'
      : 'Not Configured';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        ok
          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
          : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
      }`}
    >
      {label}
    </span>
  );
}
