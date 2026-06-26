/**
 * TooltipProvider Component
 *
 * Context provider for global tooltip configuration and state management.
 * Allows tooltips to share configuration and coordinate behavior across the app.
 */

import React, { createContext, useContext, ReactNode } from 'react';
import type { TooltipConfig } from '@/types/tooltip';
import { DEFAULT_TOOLTIP_CONFIG } from '@/types/tooltip';

interface TooltipContextValue {
  globalConfig: TooltipConfig;
  updateGlobalConfig: (config: Partial<TooltipConfig>) => void;
}

const TooltipContext = createContext<TooltipContextValue | undefined>(undefined);

interface TooltipProviderProps {
  children: ReactNode;
  defaultConfig?: Partial<TooltipConfig>;
}

export const TooltipProvider: React.FC<TooltipProviderProps> = ({
  children,
  defaultConfig = {},
}) => {
  const [globalConfig, setGlobalConfig] = React.useState<TooltipConfig>({
    ...DEFAULT_TOOLTIP_CONFIG,
    ...defaultConfig,
  });

  const updateGlobalConfig = (config: Partial<TooltipConfig>) => {
    setGlobalConfig((prev) => ({ ...prev, ...config }));
  };

  return (
    <TooltipContext.Provider value={{ globalConfig, updateGlobalConfig }}>
      {children}
    </TooltipContext.Provider>
  );
};

export const useTooltipContext = (): TooltipContextValue => {
  const context = useContext(TooltipContext);
  if (!context) {
    throw new Error('useTooltipContext must be used within a TooltipProvider');
  }
  return context;
};