import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import type { CourtId, TournamentDB } from '../types/tournament';
import {
  ensureSeeded,
  flushPendingDrafts,
  normalizeTournamentDB,
  readDemoDB,
} from '../lib/courtActions';
import {
  type DeviceMode,
  getDeviceId,
  getDeviceMode as readStoredDeviceMode,
  getMyPlayer as readStoredMyPlayer,
  setDeviceMode as writeStoredDeviceMode,
  setMyPlayer as writeStoredMyPlayer,
} from '../lib/device';
import { db as firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import { createFreshSeedData } from '../lib/seed';

interface TournamentContextValue {
  db: TournamentDB;
  loading: boolean;
  isDemoMode: boolean;
  isConnected: boolean;
  deviceId: string;
  heldCourtId: CourtId | null;
  myPlayer: string | null;
  setMyPlayer: (name: string | null) => void;
  deviceMode: DeviceMode;
  setDeviceMode: (mode: DeviceMode) => void;
  isRefereeKiosk: boolean;
  playerPickerOpen: boolean;
  openPlayerPicker: () => void;
  closePlayerPicker: () => void;
}

const TournamentContext = createContext<TournamentContextValue | null>(null);

export const TournamentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<TournamentDB>(() =>
    isFirebaseConfigured ? createFreshSeedData() : readDemoDB()
  );
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [myPlayer, setMyPlayerState] = useState<string | null>(() => readStoredMyPlayer());
  const [deviceMode, setDeviceModeState] = useState<DeviceMode>(() => readStoredDeviceMode());
  const [playerPickerOpen, setPlayerPickerOpen] = useState<boolean>(false);
  const deviceId = useMemo(() => getDeviceId(), []);
  const latestDbRef = React.useRef<TournamentDB>(data);
  latestDbRef.current = data;

  const setMyPlayer = useCallback(
    (name: string | null) => {
      writeStoredMyPlayer(name);
      setMyPlayerState(name);
      if (name) {
        writeStoredDeviceMode('player');
        setDeviceModeState('player');
      } else if (deviceMode === 'player') {
        writeStoredDeviceMode('spectator');
        setDeviceModeState('spectator');
      }
    },
    [deviceMode]
  );

  const setDeviceMode = useCallback((mode: DeviceMode) => {
    writeStoredDeviceMode(mode);
    setDeviceModeState(mode);
    if (mode === 'referee_kiosk' || mode === 'spectator') {
      writeStoredMyPlayer(null);
      setMyPlayerState(null);
    }
  }, []);

  const openPlayerPicker = useCallback(() => setPlayerPickerOpen(true), []);
  const closePlayerPicker = useCallback(() => setPlayerPickerOpen(false), []);

  useEffect(() => {
    if (!isFirebaseConfigured || !firebaseDb) {
      setData(readDemoDB());
      setLoading(false);
      setIsConnected(true);

      const handleUpdate = () => setData(readDemoDB());
      window.addEventListener('fwb-demo-update', handleUpdate);
      window.addEventListener('storage', handleUpdate);

      let bc: BroadcastChannel | null = null;
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('fwb_demo_sync');
        bc.onmessage = handleUpdate;
      }

      return () => {
        window.removeEventListener('fwb-demo-update', handleUpdate);
        window.removeEventListener('storage', handleUpdate);
        bc?.close();
      };
    }

    let isMounted = true;
    ensureSeeded().catch((err) => {
      console.error('Firebase auto-seed error:', err);
    });

    const rootRef = ref(firebaseDb, '/');
    const unsubData = onValue(rootRef, (snapshot) => {
      if (!isMounted) return;
      const val = snapshot.val();
      if (!val || !val.tournament) {
        ensureSeeded().catch((err) => {
          console.error('Firebase auto-seed retry error:', err);
        });
        return;
      }
      const normalized = normalizeTournamentDB(val);
      setData(normalized);
      setLoading(false);
    });

    const connectedRef = ref(firebaseDb, '.info/connected');
    const unsubConn = onValue(connectedRef, (snap) => {
      if (!isMounted) return;
      const connected = Boolean(snap.val());
      setIsConnected(connected);
      if (connected) {
        flushPendingDrafts(latestDbRef.current).catch(() => {});
      }
    });

    return () => {
      isMounted = false;
      unsubData();
      unsubConn();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const heldCourtId: CourtId | null = useMemo(() => {
    if (data.courts['1'].activeDeviceId === deviceId) return '1';
    if (data.courts['2'].activeDeviceId === deviceId) return '2';
    return null;
  }, [data.courts, deviceId]);

  const isRefereeKiosk = deviceMode === 'referee_kiosk' || heldCourtId !== null;

  const value = useMemo<TournamentContextValue>(
    () => ({
      db: data,
      loading,
      isDemoMode: !isFirebaseConfigured,
      isConnected,
      deviceId,
      heldCourtId,
      myPlayer,
      setMyPlayer,
      deviceMode,
      setDeviceMode,
      isRefereeKiosk,
      playerPickerOpen,
      openPlayerPicker,
      closePlayerPicker,
    }),
    [
      data,
      loading,
      isConnected,
      deviceId,
      heldCourtId,
      myPlayer,
      setMyPlayer,
      deviceMode,
      setDeviceMode,
      isRefereeKiosk,
      playerPickerOpen,
      openPlayerPicker,
      closePlayerPicker,
    ]
  );

  return <TournamentContext.Provider value={value}>{children}</TournamentContext.Provider>;
};

export function useTournament(): TournamentContextValue {
  const ctx = useContext(TournamentContext);
  if (!ctx) {
    throw new Error('useTournament must be used within TournamentProvider');
  }
  return ctx;
}
