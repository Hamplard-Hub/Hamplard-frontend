'use client';

import { useEffect, useState } from 'react';
import { Loader2, TrendingUp } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import ProgressList from '@/components/dashboard/ProgressList';
import { EmptyState } from '@/components/ui/EmptyState';
import { enrollmentsApi } from '@/lib/api/services';
import type { Enrollment } from '@/types';

export default function ProgressPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    enrollmentsApi.getMy(1, 100)
      .then((response) => setEnrollments(response.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="section-heading">Learning Progress</h1>
        <p className="text-sm text-ink-500 mt-0.5">Track your journey across every enrolled course.</p>
      </div>
      {loading ? (
        <div className="flex justify-center py-16" aria-label="Loading progress">
          <Loader2 className="w-6 h-6 text-saffron-500 animate-spin" />
        </div>
      ) : enrollments.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-6 h-6" />}
          title="No learning progress yet"
          description="Enroll in a course and your lessons, hours learned, and completion will be tracked here."
          actionLabel="Browse courses"
          actionHref="/courses"
        />
      ) : enrollments.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-6 h-6" aria-hidden="true" />}
          title="Your progress starts here"
          description="Once you enroll in a course, your completion, hours learned and next lessons will show up on this page."
          actionLabel="Browse courses"
          actionHref="/courses"
        />
      ) : (
        <ProgressList enrollments={enrollments} />
      )}
    </div>
  );
}
