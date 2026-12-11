import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import './styles/tokens.css';
import './styles/app.css';
import './styles/motion.css';
import './styles/task-focus.css';
import './styles/task-command.css';
import './styles/task-collaboration.css';
import './styles/agent-card.css';
import './styles/agent-state.css';
import './styles/agent-editing.css';
import './styles/dashboard-layouts.css';
import './styles/planet-layout.css';
import './styles/dual-orbit.css';
import './styles/agent-boundaries.css';
import './styles/task-heading.css';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 创建应用并注册共享状态。 */
createApp(App).use(createPinia()).mount('#app');
