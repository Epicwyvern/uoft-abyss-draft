import { useRoom } from '../../net/RoomContext';
import { ClearTimesScreen } from '../../screens/ClearTimesScreen';
import { CoinFlipScreen } from '../../screens/CoinFlipScreen';
import { DraftScreen } from '../../screens/DraftScreen';
import { LobbyScreen } from '../../screens/LobbyScreen';
import { PrepScreen } from '../../screens/PrepScreen';
import { SettingsScreen } from '../../screens/SettingsScreen';
import { VerificationScreen } from '../../screens/VerificationScreen';
import { WinnerScreen } from '../../screens/WinnerScreen';
import type { StageScreensProps } from '../screens';

/** 7.2 Spiral Abyss Tourney: one screen per stage. */
export function Abyss72Screens({ match, dispatch, onGoOnline, onMenu }: StageScreensProps) {
  const room = useRoom().mode;
  switch (match.stage) {
    case 'settings':
      return room === 'team' || room === 'broadcast' ? (
        <LobbyScreen match={match} />
      ) : (
        <SettingsScreen match={match} dispatch={dispatch} onGoOnline={onGoOnline} onMenu={onMenu} />
      );
    case 'coinflip':
      return <CoinFlipScreen match={match} dispatch={dispatch} />;
    case 'prep':
      return <PrepScreen match={match} dispatch={dispatch} />;
    case 'draft':
      return <DraftScreen match={match} dispatch={dispatch} />;
    case 'verification':
      // A saved match from before the lineups existed falls back to the draft screen.
      return match.verification ? (
        <VerificationScreen match={match} dispatch={dispatch} />
      ) : (
        <DraftScreen match={match} dispatch={dispatch} />
      );
    case 'clearTimes':
      return match.clearTimes && match.verification ? (
        <ClearTimesScreen match={match} dispatch={dispatch} />
      ) : (
        <DraftScreen match={match} dispatch={dispatch} />
      );
    case 'result':
      return match.clearTimes && match.verification ? (
        <WinnerScreen match={match} dispatch={dispatch} />
      ) : (
        <DraftScreen match={match} dispatch={dispatch} />
      );
  }
}
