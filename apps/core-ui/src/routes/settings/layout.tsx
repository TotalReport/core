import { Outlet } from '@modern-js/runtime/router';

export default function SettingsLayout() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Outlet />
    </div>
  );
}
