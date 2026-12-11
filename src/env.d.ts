import type { BoardBridge } from '../api/types';
declare global { interface Window { board?: BoardBridge } }
declare module '*.vue' { import type { DefineComponent } from 'vue'; const component: DefineComponent; export default component }
