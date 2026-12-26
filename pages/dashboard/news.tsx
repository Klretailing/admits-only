import Head from 'next/head';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import NewsFeedPage from '../../components/news/NewsFeedPage';

export default function StudentNews() {
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => { if (status === 'unauthenticated') router.push('/auth/login'); }, [status, router]);
  return (
    <DashboardLayout>
      <Head><title>News | AdmitsOnly</title></Head>
      <NewsFeedPage />
    </DashboardLayout>
  );
}
