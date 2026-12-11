import { defineStore } from 'pinia';
import { useDashboardPreferences } from '../hooks/useDashboardPreferences';
/** @author dengwei @date 2026-10-10 08:39:02 @desc 三种布局与折叠导航共用持久化设置，不影响任务数据。 */
export const useDashboardSettings=defineStore('dashboard-settings',useDashboardPreferences);

