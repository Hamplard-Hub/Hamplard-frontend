'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/hooks/use-auth-store';
import { useToastContext } from '@/components/ui/ToastProvider';

export default function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const toast = useToastContext();

  const isInstructor = user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN';
  const isBlocked = !!user && !isInstructor;

  useEffect(() => {
    if (!isBlocked) return;
    toast.warning({
      title: 'Instructor access only',
      description: 'You need an instructor account to view this page.',
    });
    router.replace('/teach');
  }, [isBlocked, router, toast]);

  if (isBlocked) return null;

  return <>{children}</>;
}
