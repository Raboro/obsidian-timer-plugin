import { Notice } from 'obsidian';
import { useEffect, useRef, useState } from 'react';
import { notificationUrl } from 'src/notificationSound';
import Timer from 'src/timer/timer';
import ClockUi from './clockUi';
import ControlButtonsUi from './controlButtonsUi';
import TimerButtonsUi from './timerButtonsUi';

interface ITimerUi {
  timerInput: Timer | null;
  updatedSettings: boolean;
  useOsNotification: boolean;
  statusBarItem: HTMLElement;
}

export default function TimerUi({
  timerInput,
  updatedSettings,
  statusBarItem,
  useOsNotification,
}: Readonly<ITimerUi>) {
  const getStartState = (): Timer => {
    let timerValue = null;
    if (!updatedSettings) {
      timerValue = timerInput ?? new Timer();
    }
    return timerValue ?? new Timer();
  };

  const timerRef = useRef(getStartState());
  const [clock, setClock] = useState(() => timerRef.current.access());
  const [timerExpired, setTimerExpired] = useState(false);
  const [switchControlButtons, setSwitchControlButtons] = useState(false);
  const intervalIdRef = useRef<NodeJS.Timeout | null>(null);

  const updateTimer = (update: string) => {
    timerRef.current.updateTimer(update);
    setClock(timerRef.current.access());
  };

  const startTimer = () => {
    const timer = timerRef.current;
    if (timer.isFinished()) return false;
    setSwitchControlButtons(false);
    if (intervalIdRef.current) clearInterval(intervalIdRef.current);
    statusBarItem.setText(timer.toString());
    let lastTick = performance.now();
    intervalIdRef.current = setInterval(() => {
      // Background tabs can delay callbacks. Keep the fractional second for the next tick.
      const elapsed = Math.floor((performance.now() - lastTick) / 1000);
      if (elapsed < 1) return;
      lastTick += elapsed * 1000;
      timer.elapse(elapsed);
      setClock(timer.access());
      statusBarItem.setText(timer.toString());
      if (timer.isFinished() && intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        setTimerExpired(true);
      }
    }, 1000) as NodeJS.Timeout;
    return true;
  };

  const stopTimer = () => {
    if (intervalIdRef.current) clearInterval(intervalIdRef.current);
  };

  const resetTimer = () => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
      timerRef.current = new Timer();
      setClock(timerRef.current.access());
      setTimerExpired(false);
    }
  };

  // biome-ignore lint: startTimer as dependency to fix issue leads to another issue
  useEffect(() => {
    if (!timerInput) startTimer();
    return () => {
      if (intervalIdRef.current) clearInterval(intervalIdRef.current);
    };
  }, [timerInput]);

  // biome-ignore lint: startTimer as dependency to fix issue leads to another issue
  useEffect(() => {
    if (timerExpired) {
      setSwitchControlButtons(true);
      new Audio(notificationUrl).play();
      if (useOsNotification) {
        const notificationSettings: NotificationOptions = {
          body: 'Timer is finished!!',
          requireInteraction: true,
          tag: 'obsidian-timer',
        };
        new Notification('Timer', notificationSettings);
      } else {
        new Notice('Timer is finished!!');
      }
      resetTimer();
    }
  }, [timerExpired]);

  return (
    <>
      <ClockUi timer={clock} />
      <TimerButtonsUi updateTimer={updateTimer} />
      <ControlButtonsUi
        resetTimer={resetTimer}
        startTimer={startTimer}
        stopTimer={stopTimer}
        switchControlButtons={switchControlButtons}
      />
    </>
  );
}
