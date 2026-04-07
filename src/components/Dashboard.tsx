"use client";
import { useCallback, useEffect, useMemo, useRef, useState, memo, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { TopBar } from "./TopBar";
import { BottomBar } from "./BottomBar";
import { OrbitMapPanel } from "./panels/OrbitMapPanel";
import { TelemetryPanel } from "./panels/TelemetryPanel";
import { DsnPanel } from "./panels/DsnPanel";
import { TimelinePanel } from "./panels/TimelinePanel";
import { ActivityDetailPanel } from "./panels/ActivityDetailPanel";
import { NextMilestonePanel } from "./panels/NextMilestonePanel";
import { LiveStreamPanel } from "./panels/LiveStreamPanel";
import { Apollo8Panel } from "./panels/Apollo8Panel";
import { CurrentActivitiesPanel } from "./panels/CurrentActivitiesPanel";
import { UpcomingPanel } from "./panels/UpcomingPanel";
import { MilestonesPanel } from "./panels/MilestonesPanel";
import { SolarPanel } from "./panels/SolarPanel";
import { DeltaVPanel } from "./panels/DeltaVPanel";
import { StationSchedulePanel } from "./panels/StationSchedulePanel";
import { DsnBandwidthPanel } from "./panels/DsnBandwidthPanel";
import { BuyMeACoffee } from "./BuyMeACoffee";
import { PanelVisibilityModal } from "./modals/PanelVisibilityModal";
import {
  PANEL_DEFINITIONS,
  isTypingTarget,
  type PanelColumn,
  type PanelId,
} from "@/lib/panel-visibility";
import { type TopBarItemId } from "@/lib/topbar-visibility";
import {
  deletePreset,
  getSnapshotForPresetId,
  listPresetOptions,
  readStoredPresetsState,
  saveNewPreset,
  setActivePresetId,
  writeStoredPresetsState,
  type DashboardLayoutSnapshot,
  type StoredPresetsState,
} from "@/lib/dashboard-layout-presets";
import { WakeupSongsPanel } from "./panels/WakeupSongsPanel";
import { RcsThrusterPanel } from "./panels/RcsThrusterPanel";
import { PanelErrorBoundary } from "./shared/PanelErrorBoundary";
import { useTelemetryStream } from "@/hooks/useTelemetryStream";
import { useSimTelemetry } from "@/hooks/useSimTelemetry";
import { useTimeline } from "@/hooks/useTimeline";
import { MetProvider, useMetContext } from "@/context/MetContext";
import { lerpTelemetry } from "@/lib/telemetry/lerp";
import SplashdownModal from "@/components/SplashdownModal";
import { EdlPanel } from "./panels/EdlPanel";
import { RecoveryShipPanel } from "./panels/RecoveryShipPanel";
import { ReentryBanner } from "./ReentryBanner";
import { BlackoutOverlay } from "./BlackoutOverlay";

const StateCModal = dynamic(() => import("@/components/StateCModal"), {
  ssr: false,
  loading: () => null,
});

const MemoOrbitMap = memo(OrbitMapPanel);
const MemoTimeline = memo(TimelinePanel);
const MemoTelemetry = memo(TelemetryPanel);
const MemoDsn = memo(DsnPanel);
const MemoSolar = memo(SolarPanel);
const MemoDeltaV = memo(DeltaVPanel);
const MemoEdl = memo(EdlPanel);
const MemoRecoveryShip = memo(RecoveryShipPanel);

// Re-entry mode window: activates 4h before entry interface, ends at recovery
const REENTRY_MODE_START_MS = 213 * 3600 * 1000;
const REENTRY_MODE_END_MS = 218 * 3600 * 1000;

const MemoStationSchedule = memo(StationSchedulePanel);
const MemoDsnBandwidth = memo(DsnBandwidthPanel);
const MemoActivity = memo(ActivityDetailPanel);
const MemoNextMilestone = memo(NextMilestonePanel);
const MemoCurrentActivities = memo(CurrentActivitiesPanel);
const MemoUpcoming = memo(UpcomingPanel);
const MemoMilestones = memo(MilestonesPanel);
const MemoApollo8 = memo(Apollo8Panel);
const MemoWakeupSongs = memo(WakeupSongsPanel);
const MemoRcsThrusters = memo(RcsThrusterPanel);

function PanelSlot({
  visible,
  children,
  dataPanelId,
}: {
  visible: boolean;
  children: ReactNode;
  /** When set, responsive rules can target this panel (e.g. orbit map in left column). */
  dataPanelId?: string;
}) {
  return (
    <div data-panel-id={dataPanelId} style={{ display: visible ? undefined : "none" }}>
      {children}
    </div>
  );
}

const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "";
const BUILD_CHECK_INTERVAL = 60_000; // check every 60 seconds

function useBuildCheck() {
  // Restore scroll position after a build-triggered reload
  useEffect(() => {
    const savedScroll = sessionStorage.getItem("scrollRestore");
    if (savedScroll) {
      sessionStorage.removeItem("scrollRestore");
      const y = parseInt(savedScroll, 10);
      // Defer so the layout has rendered
      requestAnimationFrame(() => {
        const scrollable = document.querySelector(".dashboard-left") as HTMLElement
          ?? document.scrollingElement;
        if (scrollable) scrollable.scrollTop = y;
      });
    }
  }, []);

  useEffect(() => {
    if (!BUILD_ID) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch("/api/build");
        const data = await res.json();
        if (data.buildId && data.buildId !== BUILD_ID) {
          // Save scroll position before reload so we can restore it
          const scrollable = document.querySelector(".dashboard-left") as HTMLElement
            ?? document.scrollingElement;
          if (scrollable) {
            sessionStorage.setItem("scrollRestore", String(scrollable.scrollTop));
          }
          window.location.reload();
        }
      } catch {
        // ignore fetch errors
      }
    }, BUILD_CHECK_INTERVAL);
    return () => clearInterval(id);
  }, []);
}

function useLayoutPresets() {
  const [presetsState, setPresetsState] = useState<StoredPresetsState>(() => readStoredPresetsState());

  const activeSnapshot = useMemo(() => {
    return getSnapshotForPresetId(presetsState.activePresetId, presetsState);
  }, [presetsState]);

  const [panelVisibility, setPanelVisibility] = useState<Record<PanelId, boolean>>(
    () => activeSnapshot.panelVisibility,
  );
  const [panelColumns, setPanelColumns] = useState<Record<PanelId, PanelColumn>>(
    () => activeSnapshot.panelColumns,
  );
  const [topBarVisibility, setTopBarVisibility] = useState<Record<TopBarItemId, boolean>>(
    () => activeSnapshot.topBarVisibility,
  );

  // When active preset changes, sync the live state
  const applySnapshot = useCallback((snap: DashboardLayoutSnapshot) => {
    setPanelVisibility(snap.panelVisibility);
    setPanelColumns(snap.panelColumns);
    setTopBarVisibility(snap.topBarVisibility);
  }, []);

  const presetOptions = useMemo(() => listPresetOptions(presetsState), [presetsState]);

  const handlePresetChange = useCallback(
    (presetId: string) => {
      const next = setActivePresetId(presetId, presetsState);
      setPresetsState(next);
      writeStoredPresetsState(next);
      applySnapshot(getSnapshotForPresetId(presetId, next));
    },
    [presetsState, applySnapshot],
  );

  const handleSavePreset = useCallback(
    (name: string): boolean => {
      const currentSnapshot: DashboardLayoutSnapshot = {
        panelVisibility,
        panelColumns,
        topBarVisibility,
      };
      const result = saveNewPreset(name, currentSnapshot, presetsState);
      if (!result) return false;
      setPresetsState(result.state);
      writeStoredPresetsState(result.state);
      return true;
    },
    [panelVisibility, panelColumns, topBarVisibility, presetsState],
  );

  const handleDeletePreset = useCallback(() => {
    const next = deletePreset(presetsState.activePresetId, presetsState);
    setPresetsState(next);
    writeStoredPresetsState(next);
    applySnapshot(getSnapshotForPresetId(next.activePresetId, next));
  }, [presetsState, applySnapshot]);

  const handlePanelToggle = useCallback((id: PanelId, visible: boolean) => {
    setPanelVisibility((prev) => ({ ...prev, [id]: visible }));
  }, []);

  const handleColumnChange = useCallback((id: PanelId, col: PanelColumn) => {
    setPanelColumns((prev) => ({ ...prev, [id]: col }));
  }, []);

  const handleTopBarToggle = useCallback((id: TopBarItemId, visible: boolean) => {
    setTopBarVisibility((prev) => ({ ...prev, [id]: visible }));
  }, []);

  return {
    panelVisibility,
    panelColumns,
    topBarVisibility,
    presetsState,
    presetOptions,
    handlePresetChange,
    handleSavePreset,
    handleDeletePreset,
    handlePanelToggle,
    handleColumnChange,
    handleTopBarToggle,
  };
}

function DashboardInner() {
  useBuildCheck();

  // Dashboard is a fixed grid on desktop — prevent body scroll to avoid
  // phantom scroll in some browsers (Brave, Firefox). On mobile (<=768px)
  // the layout switches to a vertically stacked single-column flow that
  // REQUIRES body scrolling, so skip the override there.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 769px)");
    function apply(): void {
      if (mql.matches) {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
      } else {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
      }
    }
    apply();
    mql.addEventListener("change", apply);
    return () => {
      mql.removeEventListener("change", apply);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  const { metMs, mode, simMetMs } = useMetContext();

  const {
    panelVisibility,
    panelColumns,
    topBarVisibility,
    presetsState,
    presetOptions,
    handlePresetChange,
    handleSavePreset,
    handleDeletePreset,
    handlePanelToggle,
    handleColumnChange,
    handleTopBarToggle,
  } = useLayoutPresets();

  const [showPanelModal, setShowPanelModal] = useState(false);
  const [dsnSimNoComm, setDsnSimNoComm] = useState(false);

  // Keyboard shortcut: 'M' toggles the panel visibility modal
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isTypingTarget(e.target)) return;
      if (e.key === "m" || e.key === "M") {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        setShowPanelModal((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "d" && e.key !== "D") return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      setDsnSimNoComm((prev) => !prev);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Live SSE stream — always running, provides connected/lastUpdate/reconnecting
  const {
    telemetry: liveTelemetry,
    prevTelemetry: livePrevTelemetry,
    stateVector: liveStateVector,
    moonPosition: liveMoonPosition,
    dsn,
    arow,
    arowLastUpdate,
    solar,
    connected,
    reconnecting,
    lastUpdate,
    visitorCount,
    splashdownTriggered,
    stateCActive,
    stateCTriggeredAt,
  } = useTelemetryStream();

  // Splashdown modal — dismiss is scoped to the current trigger event.
  // localStorage stores the trigger timestamp that was dismissed, so a new
  // trigger (different timestamp) will always show again.
  const [showSplashdown, setShowSplashdown] = useState(false);
  const lastTriggerRef = useRef<boolean>(false);

  useEffect(() => {
    if (splashdownTriggered && !lastTriggerRef.current) {
      // Rising edge: new trigger event, clear any prior dismissal
      localStorage.removeItem("splashdown-dismissed");
      setShowSplashdown(true);
    } else if (splashdownTriggered) {
      // Still triggered (e.g. client reconnected) — respect prior dismissal
      const dismissed = localStorage.getItem("splashdown-dismissed");
      if (!dismissed) setShowSplashdown(true);
    } else {
      // Admin retracted — close for everyone
      setShowSplashdown(false);
    }
    lastTriggerRef.current = splashdownTriggered;
  }, [splashdownTriggered]);

  function handleDismissSplashdown() {
    setShowSplashdown(false);
    localStorage.setItem("splashdown-dismissed", "1");
  }

  // Overlay state — takes precedence over other overlays when active
  const [showStateC, setShowStateC] = useState(false);
  const lastStateCRef = useRef<boolean>(false);

  useEffect(() => {
    if (stateCActive && !lastStateCRef.current) {
      localStorage.removeItem("sc-dismissed");
      setShowStateC(true);
    } else if (stateCActive) {
      const dismissed = localStorage.getItem("sc-dismissed");
      if (!dismissed) setShowStateC(true);
    } else {
      setShowStateC(false);
    }
    lastStateCRef.current = stateCActive;
  }, [stateCActive]);

  function handleDismissStateC() {
    setShowStateC(false);
    localStorage.setItem("sc-dismissed", "1");
  }

  // SIM-mode historical fetch — returns full snapshots from /api/snapshot
  const {
    telemetry: simTelemetry,
    stateVector: simStateVector,
    moonPosition: simMoonPosition,
    dsn: simDsn,
    solar: simSolar,
  } = useSimTelemetry(mode, simMetMs);

  // In SIM mode prefer snapshot-derived values; fall back to live if not yet loaded.
  // Note: AROW position (params 2003-2005) is in a different reference frame than
  // JPL Horizons and produces a ~6,000 km offset, so we do NOT use it for distance
  // calculations. JPL-derived distances update every 5 minutes which is sufficient.
  const rawTelemetry = mode === "SIM" ? (simTelemetry ?? liveTelemetry) : liveTelemetry;
  const prevTelemetry = mode === "SIM" ? null : livePrevTelemetry;
  const stateVector = mode === "SIM" ? (simStateVector ?? liveStateVector) : liveStateVector;
  const moonPosition = mode === "SIM" ? (simMoonPosition ?? liveMoonPosition) : liveMoonPosition;

  // Interpolate telemetry at 2 Hz — quantize metMs to 500ms buckets
  const quantizedMetMs = Math.floor(metMs / 500) * 500;
  const telemetry = useMemo(() => {
    if (prevTelemetry && rawTelemetry) {
      return lerpTelemetry(prevTelemetry, rawTelemetry, quantizedMetMs);
    }
    return rawTelemetry;
  }, [prevTelemetry, rawTelemetry, quantizedMetMs]);
  const dsnData = mode === "SIM" ? (simDsn ?? dsn) : dsn;
  const solarData = mode === "SIM" ? (simSolar ?? solar) : solar;

  const timeline = useTimeline(metMs);

  const safe = (name: string, node: ReactNode) => (
    <PanelErrorBoundary panelName={name}>{node}</PanelErrorBoundary>
  );

  // The override suppresses re-entry celebrations and applies a subdued theme.
  const isReentryMode =
    !stateCActive && metMs >= REENTRY_MODE_START_MS && metMs < REENTRY_MODE_END_MS;

  function renderMovablePanel(id: PanelId): ReactNode {
    switch (id) {
      case "orbitMap":
        return safe(
          "Orbit Map",
          <MemoOrbitMap
            stateVector={stateVector}
            moonPosition={moonPosition}
            metMs={metMs}
            telemetry={telemetry}
          />,
        );
      case "telemetry":
        return safe(
          "Telemetry",
          <MemoTelemetry
            telemetry={telemetry}
            timeline={timeline}
            arow={mode === "LIVE" ? arow : null}
          />,
        );
      case "rcsThrusters":
        return safe("RCS Thrusters", <MemoRcsThrusters arow={mode === "LIVE" ? arow : null} />);
      case "dsn":
        return safe("DSN", <MemoDsn dsn={dsnData} simNoComm={dsnSimNoComm} />);
      case "stationSchedule":
        return safe("Station Schedule", <MemoStationSchedule stateVector={stateVector} />);
      case "dsnBandwidth":
        return safe("DSN Bandwidth", <MemoDsnBandwidth dsn={dsnData} />);
      case "solar":
        return safe("Solar", <MemoSolar solar={solarData} />);
      case "deltaV":
        return safe("Delta-V", <MemoDeltaV metMs={metMs} />);
      case "activityDetail":
        return safe("Activity", <MemoActivity timeline={timeline} metMs={metMs} />);
      case "nextMilestone":
        return safe("Next Milestone", <MemoNextMilestone timeline={timeline} metMs={metMs} />);
      case "liveStream":
        return safe("Live Stream", <LiveStreamPanel />);
      case "apollo8":
        return safe("Apollo 8", <MemoApollo8 metMs={metMs} />);
      case "wakeupSongs":
        return safe("Wake-Up Songs", <MemoWakeupSongs />);
      case "currentActivities":
        return safe("Activities", <MemoCurrentActivities timeline={timeline} />);
      case "upcoming":
        return safe("Upcoming", <MemoUpcoming timeline={timeline} metMs={metMs} />);
      case "milestones":
        return safe("Milestones", <MemoMilestones timeline={timeline} metMs={metMs} />);
      case "timeline":
        return null;
      default: {
        const _exhaustive: never = id;
        return _exhaustive;
      }
    }
  }

  function columnPanels(col: PanelColumn): ReactNode {
    return PANEL_DEFINITIONS.map((row) => {
      if (row.id === "timeline") return null;
      if (panelColumns[row.id] !== col) return null;
      return (
        <PanelSlot
          key={row.id}
          visible={panelVisibility[row.id]}
          dataPanelId={row.id === "orbitMap" ? "orbitMap" : undefined}
        >
          {renderMovablePanel(row.id)}
        </PanelSlot>
      );
    });
  }

  return (
    <div
      id="main-content"
      role="main"
      className={`dashboard-grid${isReentryMode ? " reentry-mode" : ""}${stateCActive ? " state-c-mode" : ""}`}
    >
      <div className="dashboard-topbar">
        <TopBar
          metMs={metMs}
          telemetry={telemetry}
          dsn={dsnData}
          timeline={timeline}
          connected={connected}
          reconnecting={reconnecting}
          lastUpdate={lastUpdate}
          visitorCount={visitorCount}
          barVisibility={topBarVisibility}
          hideNextEvent={isReentryMode}
        />
        {isReentryMode && <ReentryBanner metMs={metMs} />}
      </div>
      <div className="dashboard-left">{columnPanels("left")}</div>
      {panelVisibility.timeline && (
        <div className="dashboard-timeline">
          {safe("Timeline", <MemoTimeline metMs={metMs} timeline={timeline} />)}
        </div>
      )}
      <div className="dashboard-center">
        {isReentryMode && (
          <>
            <div style={{ position: "relative" }}>
              {safe("EDL", <MemoEdl metMs={metMs} telemetry={telemetry} />)}
              <BlackoutOverlay arowLastUpdate={arowLastUpdate} isReentryMode={isReentryMode} />
            </div>
            {safe("Recovery Ship", <MemoRecoveryShip />)}
          </>
        )}
        {columnPanels("center")}
      </div>
      <div className="dashboard-right">{columnPanels("right")}</div>
      <div className="dashboard-bottombar">
        <BottomBar milestones={timeline.raw?.milestones ?? []} lastUpdate={lastUpdate} />
      </div>
      <BuyMeACoffee />
      {/* ChangelogModal lives in BottomBar to avoid double-mount */}

      {/* Settings button — fixed bottom-left, opens panel visibility modal */}
      <button
        type="button"
        onClick={() => setShowPanelModal(true)}
        aria-label="Layout settings (M)"
        title="Layout settings (M)"
        style={{
          position: "fixed",
          bottom: 4,
          left: 8,
          zIndex: 900,
          width: 28,
          height: 28,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg-panel)",
          border: "1px solid var(--border-panel)",
          borderRadius: 6,
          color: "var(--text-secondary)",
          cursor: "pointer",
          fontSize: 14,
          lineHeight: 1,
          transition: "color 0.15s, border-color 0.15s",
        }}
      >
        &#9881;
      </button>

      <PanelVisibilityModal
        isOpen={showPanelModal}
        onClose={() => setShowPanelModal(false)}
        activePresetId={presetsState.activePresetId}
        presetOptions={presetOptions}
        onPresetChange={handlePresetChange}
        onSavePreset={handleSavePreset}
        onDeletePreset={handleDeletePreset}
        topBarVisibility={topBarVisibility}
        onTopBarToggle={handleTopBarToggle}
        visibility={panelVisibility}
        onToggle={handlePanelToggle}
        columns={panelColumns}
        onColumnChange={handleColumnChange}
      />
      <SplashdownModal
        isOpen={showSplashdown && !stateCActive}
        onDismiss={handleDismissSplashdown}
        metMs={metMs}
      />
      {stateCActive && (
        <StateCModal
          isOpen={showStateC}
          triggeredAt={stateCTriggeredAt}
          onDismiss={handleDismissStateC}
        />
      )}
    </div>
  );
}

export function Dashboard() {
  return (
    <MetProvider>
      <DashboardInner />
    </MetProvider>
  );
}
