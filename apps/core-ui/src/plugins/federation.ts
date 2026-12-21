import { createInstance } from '@module-federation/runtime';
import * as ReactQuery from '@tanstack/react-query';
import * as PluginApi from '@total-report/widget-plugin-api';
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import packageJson from '../../package.json' with { type: 'json' };

const shareSingleton = (version: string, lib: unknown) => ({
  version,
  scope: 'default',
  lib: () => lib,
  shareConfig: { singleton: true, requiredVersion: `^${version}` },
});

/**
 * Module Federation host, created at runtime: plugin UIs are remotes
 * registered from `GET /v1/plugins`, and these packages are shared with
 * them as singletons. No bundler plugin is involved on the host side.
 */
export const federation = createInstance({
  name: 'total_report_host',
  remotes: [],
  shared: {
    react: shareSingleton(React.version, React),
    'react-dom': shareSingleton(ReactDOM.version, ReactDOM),
    '@tanstack/react-query': shareSingleton(
      packageJson.dependencies['@tanstack/react-query'],
      ReactQuery,
    ),
    '@total-report/widget-plugin-api': shareSingleton(
      `${PluginApi.PLUGIN_API_VERSION}.0.0`,
      PluginApi,
    ),
  },
});
