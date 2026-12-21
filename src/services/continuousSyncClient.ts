/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * continuousSyncClient.ts
 * Frontend Client Service for Continuous Automated Synchronization & Event-Driven Updates.
 * Integrates Frontend (SSE + Local Storage), Backend (Express API), Firebase (Firestore onSnapshot), and Google Drive.
 */

import { collection, onSnapshot, query, limit, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { EcosystemSyncEvent, EcosystemSyncStatus } from '../server/continuousSyncEngine';

type EventListener = (event: EcosystemSyncEvent) => void;
type StatusListener = (status: EcosystemSyncStatus) => void;

class ContinuousSyncClient {
  private eventSource: EventSource | null = null;
  private eventListeners: Set<EventListener> = new Set();
  private statusListeners: Set<StatusListener> = new Set();
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private isConnecting: boolean = false;
  private unsubscribeFirestoreEvents: (() => void) | null = null;
  private cachedStatus: EcosystemSyncStatus | null = null;
  private isConnected: boolean = false;

  constructor() {
    this.connectSse();
    this.listenFirestoreSyncEvents();
  }

  /**
   * Connect to Server-Sent Events stream from Express backend
   */
  private connectSse() {
    if (this.eventSource || this.isConnecting) return;
    this.isConnecting = true;

    try {
      this.eventSource = new EventSource('/api/sync/stream');

      this.eventSource.onopen = () => {
        this.isConnected = true;
        this.isConnecting = false;
        console.log('[ContinuousSyncClient] 🟢 Connected to Backend SSE Stream.');
      };

      this.eventSource.addEventListener('ecosystem_sync', (e: MessageEvent) => {
        try {
          const parsed: EcosystemSyncEvent = JSON.parse(e.data);
          this.notifyEventListeners(parsed);
        } catch (err) {
          console.warn('[ContinuousSyncClient] Malformed SSE event data:', err);
        }
      });

      this.eventSource.addEventListener('handshake', (e: MessageEvent) => {
        this.isConnected = true;
      });

      this.eventSource.onerror = () => {
        this.isConnected = false;
        this.cleanupSse();
        // Exponential reconnect
        if (!this.reconnectTimeout) {
          this.reconnectTimeout = setTimeout(() => {
            this.reconnectTimeout = null;
            this.connectSse();
          }, 3500);
        }
      };
    } catch (e) {
      this.isConnecting = false;
    }
  }

  private cleanupSse() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.isConnecting = false;
  }

  /**
   * Real-time Firebase Firestore listener on /sync_events collection
   * Guarantees event reception even if the browser briefly disconnects from the SSE stream.
   */
  private listenFirestoreSyncEvents() {
    try {
      const eventsCol = collection(db, 'sync_events');
      const q = query(eventsCol, orderBy('timestamp', 'desc'), limit(15));

      this.unsubscribeFirestoreEvents = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data() as EcosystemSyncEvent;
            this.notifyEventListeners(data);
          }
        });
      }, (err) => {
        console.warn('[ContinuousSyncClient] Firestore sync_events listener notice:', err.message);
      });
    } catch (e) {
      console.warn('[ContinuousSyncClient] Unable to bind Firestore events listener:', e);
    }
  }

  /**
   * Dispatch an ecosystem sync event from the Frontend to Backend, Firebase, and Google Drive
   */
  public async emitSyncEvent(params: {
    eventType: 'CREATE' | 'UPDATE' | 'DELETE' | 'SYNC_ALL' | 'RECONCILE' | 'DRIVE_BACKUP';
    entity: string;
    entityId?: string;
    payload?: any;
    payloadSummary?: string;
  }): Promise<{ success: boolean; event?: EcosystemSyncEvent; error?: string }> {
    try {
      const response = await fetch('/api/sync/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: params.eventType,
          layer: 'frontend',
          entity: params.entity,
          entityId: params.entityId,
          payload: params.payload,
          payloadSummary: params.payloadSummary || `${params.eventType} on ${params.entity} from Frontend`
        })
      });

      if (!response.ok) {
        throw new Error(`Event dispatch failed with status: ${response.status}`);
      }

      const resData = await response.json();
      return { success: true, event: resData.event };
    } catch (err: any) {
      console.warn('[ContinuousSyncClient] Event dispatch deferred or offline:', err.message || err);
      return { success: false, error: err.message || String(err) };
    }
  }

  /**
   * Trigger complete full-ecosystem cross-layer reconciliation
   */
  public async triggerReconcile(trigger: string = 'frontend_manual'): Promise<any> {
    try {
      const res = await fetch('/api/sync/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trigger })
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || String(e) };
    }
  }

  /**
   * Query the latest sync status and metrics across all 4 layers
   */
  public async fetchStatus(): Promise<EcosystemSyncStatus | null> {
    try {
      const res = await fetch(`/api/sync/status?_=${Date.now()}`);
      if (res.ok) {
        const json = await res.json();
        this.cachedStatus = json.status;
        this.notifyStatusListeners(json.status);
        return json.status;
      }
    } catch (e) {
      // Offline fallback
    }
    return this.cachedStatus;
  }

  /**
   * Subscribe to incoming ecosystem events
   */
  public subscribeEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  /**
   * Subscribe to status updates
   */
  public subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  private notifyEventListeners(event: EcosystemSyncEvent) {
    this.eventListeners.forEach(fn => {
      try { fn(event); } catch (e) {}
    });
  }

  private notifyStatusListeners(status: EcosystemSyncStatus) {
    this.statusListeners.forEach(fn => {
      try { fn(status); } catch (e) {}
    });
  }

  public getIsConnected() {
    return this.isConnected;
  }
}

// Singleton frontend client instance
export const continuousSyncClient = new ContinuousSyncClient();
