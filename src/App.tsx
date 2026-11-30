import { useMatch } from './state/useMatch';
import { SettingsScreen } from './screens/SettingsScreen';
import { CoinFlipScreen } from './screens/CoinFlipScreen';
import { PrepScreen } from './screens/PrepScreen';
import { DraftScreen } from './screens/DraftScreen';
import { VerificationScreen } from './screens/VerificationScreen';

export default function App() {
  const [match, dispatch] = useMatch();

  switch (match.stage) {
    case 'settings':
      return <SettingsScreen match={match} dispatch={dispatch} />;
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
  }
}
