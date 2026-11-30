import { SocketClient } from './network/socketClient.js';
import { createTitleLobby } from './ui/titleLobby.js';
import { startPhase1Arena } from './game/engine.js';

const socketClient = new SocketClient();
const lobby = createTitleLobby({ socketClient });
let arenaStarted = false;

socketClient.onGameStarted = () => {
  if (arenaStarted) return;
  arenaStarted = true;
  lobby.hide();
  startPhase1Arena({ socketClient });
};
