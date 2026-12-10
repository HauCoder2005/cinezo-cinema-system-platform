import type { ReactNode } from "react";

export interface PageContainerProps {
  children: ReactNode;
  className?: string;
}

export interface SectionWindowProps extends PageContainerProps {
  id?: string;
}

export interface SectionWindowHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export interface SectionWindowBodyProps extends PageContainerProps {
  noPadding?: boolean;
}
