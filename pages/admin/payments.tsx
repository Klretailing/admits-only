import SetupList from '../../components/admin/SetupList';
import EssaySales from '../../components/EssaySales';
import { AdminPage, LoadNote, useAdminData } from '../../components/admin/ui';
import { Card, CardHead } from '../../components/parent/ui';
import type { SetupItem } from '../api/admin/setup';

export default function AdminPayments() {
  const { data, failed, retry } = useAdminData<{ items: SetupItem[] }>('/api/admin/setup');
  const paypal = data?.items.filter((i) => i.id === 'paypal');
  return (
    <AdminPage title="Payments" text="Essay library sales, taken through PayPal. It's the only thing the site sells online today.">
      <div className="space-y-6">
        <Card aria-labelledby="taking"><CardHead id="taking" title="Can the site take a payment?" /><div className="mt-4">{paypal ? <SetupList items={paypal} /> : <LoadNote failed={failed} retry={retry} />}</div></Card>
        <EssaySales />
      </div>
    </AdminPage>
  );
}
