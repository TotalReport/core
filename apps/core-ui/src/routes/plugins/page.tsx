import { PluginsList } from '@/containers/plugins/plugins-list.jsx';

export default function PluginsPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-3xl">
        <PluginsList />
      </div>
    </div>
  );
}
