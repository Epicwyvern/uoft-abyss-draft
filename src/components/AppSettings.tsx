import { version } from '../../package.json';
import logo from '../assets/epicwyvern-logo.webp';
import { PRESENTATION } from '../config/presentation';
import { GIcon } from './GIcon';
import { Modal } from './Modal';
import { SfxControls, VoiceControls } from './SoundMenu';

/** Settings for this device (voice lines, interface sounds) and the credits. Nothing here is saved with a match. */
export function AppSettings({ onClose }: { onClose: () => void }) {
  const { repo, author } = PRESENTATION.app;
  return (
    <Modal
      title="Settings"
      className="app-settings"
      onClose={onClose}
      actions={
        <button className="cancel" data-autofocus onClick={onClose}>
          Close
        </button>
      }
    >
      <section className="as-section">
        <VoiceControls />
      </section>

      <section className="as-section">
        <SfxControls />
      </section>

      <section className="as-about">
        <img src={logo} alt="" width={56} height={60} />
        <div>
          <a href={author.url} target="_blank" rel="noreferrer">
            Made by {author.name}
          </a>
          <a href={repo} target="_blank" rel="noreferrer">
            Source on GitHub <GIcon name="external" />
          </a>
          <span className="as-version">v{version}</span>
        </div>
        <p className="as-fine">Fan-made, not affiliated with HoYoverse. Art from Enka.Network, voices from Yatta and the Genshin wiki, sounds from the game.</p>
      </section>
    </Modal>
  );
}
