import { redirect } from 'next/navigation';

export default function AdminDomainsRedirectPage(): never {
  redirect('/vi/dashboard/admin/domains');
}
