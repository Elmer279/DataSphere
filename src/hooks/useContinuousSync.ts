/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * useContinuousSync.ts
 * React hook for real-time continuous automated synchronization and event-driven updates.
 */

import { useState, useEffect, useCallback } from 'react';
import { continuousSyncClient } from '../services/continuousSyncClient';
import { EcosystemSyncEvent, EcosystemSyncStatus } from '../server/continuousSyncEngine';

export interface UseContinuousSyncReturn {
  isConnected: boolean;
  layers: {
    frontend: boolean;
    backend: boolean;
    firebase: boolean;
    googleDrive: boolean;
  };
  lastSyncTime: string;
  recentEvents: EcosystemSyncEvent[];
  driveFiles: Array<{ name: string; sizeBytes: number; updatedAt: string }>;
  isReconciling: boolean;
  emitSyncEvent: (params: {
    eventType: 'CREATE' | 'UPDATE' | 'DELETE' | 'SYNC_ALL' | 'RECONCILE' | 'DRIVE_BACKUP';
    entity: string;
    entityId?: string;
    payload?: any;
    payloadSummary?: string;
  }) => Promise<any>;
  reconcileNow: (trigger?: string) => Promise<any>;
  refreshStatus: () => Promise<void>;
}

export function useContinuousSync(): UseContinuousSyncReturn {
  const [isConnected, setIsConnected] = useState<boolean>(continuousSyncClient.getIsConnected());
  const [status, setStatus] = useState<EcosystemSyncStatus | null>(null);
  const [recentEvents, setRecentEvents] = useState<EcosystemSyncEvent[]>([]);
  const [lastSyncTime, setLastSyncTime] = useState<string>(new Date().toISOString());
  const [isReconciling, setIsReconciling] = useState<boolean>(false);

  // Sync state initialization and listeners
  useEffect(() => {
    // Initial status fetch
    continuousSyncClient.fetchStatus().then((s) => {
      if (s) {
        setStatus(s);
        setRecentEvents(s.recentEvents || []);
        setLastSyncTime(s.lastSyncTimestamp);
        setIsConnected(true);
      }
    });

    // Subscribe to real-time events
    const unsubEvents = continuousSyncClient.subscribeEvents((event) => {
      setIsConnected(true);
      setLastSyncTime(event.timestamp);
      setRecentEvents((prev) => {
        // Prevent duplicates
        if (prev.some((e) => e.id === event.id)) return prev;
        return [event, ...prev.slice(0, 24)];
      });
    });

    // Subscribe to status updates
    const unsubStatus = continuousSyncClient.subscribeStatus((newStatus) => {
      setStatus(newStatus);
      setLastSyncTime(newStatus.lastSyncTimestamp);
    });

    // Periodic poll for metrics (every 20s as fallback)
    const interval = setInterval(() => {
      continuousSyncClient.fetchStatus();
    }, 20000);

    return () => {
      unsubEvents();
      unsubStatus();
      clearInterval(interval);
    };
  }, []);

  const emitSyncEvent = useCallback(async (params: {
    eventType: 'CREATE' | 'UPDATE' | 'DELETE' | 'SYNC_ALL' | 'RECONCILE' | 'DRIVE_BACKUP';
    entity: string;
    entityId?: string;
    payload?: any;
    payloadSummary?: string;
  }) => {
    return await continuousSyncClient.emitSyncEvent(params);
  }, []);

  const reconcileNow = useCallback(async (trigger: string = 'user_click') => {
    setIsReconciling(true);
    try {
      const res = await continuousSyncClient.triggerReconcile(trigger);
      await continuousSyncClient.fetchStatus();
      return res;
    } finally {
      setIsReconciling(false);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    await continuousSyncClient.fetchStatus();
  }, []);

  return {
    isConnected,
    layers: {
      frontend: true,
      backend: isConnected,
      firebase: status?.firestoreConnected ?? true,
      googleDrive: status?.googleDriveVaultStatus !== 'idle'
    },
    lastSyncTime: status?.lastSyncTimestamp || lastSyncTime,
    recentEvents,
    driveFiles: status?.driveFiles || [],
    isReconciling,
    emitSyncEvent,
    reconcileNow,
    refreshStatus
  };
}
