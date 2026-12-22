'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ordersApi } from '@/lib/api/services';
import type { CreateOrderPayload } from '@/types';

/** True when the backend answered 404 for the requested order. */
export const isOrderNotFound = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 404;

/**
 * Hook to fetch the current user's orders
 * Stale time: 1 minute
 */
export const useMyOrders = () => {
  return useQuery({
    queryKey: ['orders', 'my'],
    queryFn: () => ordersApi.getMy(),
    staleTime: 1000 * 60, // 1 minute
    gcTime: 1000 * 60 * 10, // 10 minutes
  });
};

/**
 * Hook to fetch a single order with its receipt details
 * A missing order (404) is not retried.
 */
export const useOrder = (orderId: string | undefined) => {
  return useQuery({
    queryKey: ['orders', orderId],
    queryFn: () => ordersApi.get(orderId as string),
    enabled: Boolean(orderId),
    staleTime: 1000 * 60, // 1 minute
    retry: (failureCount, error) => !isOrderNotFound(error) && failureCount < 3,
  });
};

/**
 * Mutation hook for creating an order after payment
 * Invalidates the orders list on success
 */
export const useCreateOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateOrderPayload;
      idempotencyKey: string;
    }) => ordersApi.create(payload, idempotencyKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
};
