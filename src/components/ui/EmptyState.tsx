import React from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-3">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-stone-100 flex items-center justify-center text-stone-400">
        {icon}
      </div>
      <p className="text-lg font-semibold">{title}</p>
      {description && <p className="text-sm text-stone-500">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
