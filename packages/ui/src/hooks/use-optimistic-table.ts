/** @format */

import { useState, useCallback } from 'react';

interface UseOptimisticTableOptions<T> {
  data: T[];
  setData: (data: T[]) => void;
  onStatsUpdate?: (data: T[]) => void;
}

export function useOptimisticTable<T extends { id: string }>({
  data,
  setData,
  onStatsUpdate,
}: UseOptimisticTableOptions<T>) {
  const [isUpdating, setIsUpdating] = useState(false);

  const optimisticUpdate = useCallback(
    async <TResult>(
      updateFn: (data: T[]) => T[],
      apiCall: () => Promise<TResult>,
      options?: {
        onSuccess?: (result: TResult) => void;
        onError?: (error: any) => void;
        successMessage?: string;
        errorMessage?: string;
      }
    ) => {
      const previousData = [...data];
      const updatedData = updateFn(data);

      // Apply optimistic update
      setData(updatedData);
      onStatsUpdate?.(updatedData);
      setIsUpdating(true);

      try {
        const result = await apiCall();
        options?.onSuccess?.(result);

        if (options?.successMessage) {
          // You can import toast here or pass it as a dependency
          console.log(options.successMessage);
        }
      } catch (error) {
        // Revert optimistic update on error
        setData(previousData);
        onStatsUpdate?.(previousData);

        options?.onError?.(error);

        if (options?.errorMessage) {
          console.error(options.errorMessage, error);
        }
      } finally {
        setIsUpdating(false);
      }
    },
    [data, setData, onStatsUpdate]
  );

  const updateItem = useCallback(
    (
      id: string,
      updateFn: (item: T) => T,
      apiCall: () => Promise<any>,
      options?: {
        successMessage?: string;
        errorMessage?: string;
      }
    ) => {
      return optimisticUpdate(
        (currentData) =>
          currentData.map((item) => (item.id === id ? updateFn(item) : item)),
        apiCall,
        options
      );
    },
    [optimisticUpdate]
  );

  const deleteItem = useCallback(
    (
      id: string,
      apiCall: () => Promise<any>,
      options?: {
        successMessage?: string;
        errorMessage?: string;
      }
    ) => {
      return optimisticUpdate(
        (currentData) => currentData.filter((item) => item.id !== id),
        apiCall,
        options
      );
    },
    [optimisticUpdate]
  );

  const addItem = useCallback(
    (
      newItem: T,
      apiCall: () => Promise<any>,
      options?: {
        successMessage?: string;
        errorMessage?: string;
      }
    ) => {
      return optimisticUpdate(
        (currentData) => [...currentData, newItem],
        apiCall,
        options
      );
    },
    [optimisticUpdate]
  );

  return {
    optimisticUpdate,
    updateItem,
    deleteItem,
    addItem,
    isUpdating,
  };
}
