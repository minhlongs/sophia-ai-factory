import { redirect } from 'next/navigation';

export default function AdminMonitoringRedirectPage(): never {
  redirect('/vi/dashboard/admin/monitoring');
}
