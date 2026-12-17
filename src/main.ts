import './styles/main.css';
import { AppController } from './ui/AppController';

document.addEventListener('DOMContentLoaded', () => {
  const app = new AppController();
  app.init();
});
