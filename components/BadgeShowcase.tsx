"use client";

import React from "react";
import { Award, Lock, CheckCircle2 } from "lucide-react";
import type { SustainabilityBadge } from "@/lib/carbon";

const TIER_STYLES: Record<
  SustainabilityBadge["tier"],
  { bg: string; border: string; iconBg: string }
> = {
  BRONZE: {
    bg: "bg-amber-50/70",
    border: "border-amber-200",
    iconBg: "bg-amber-700 text-white",
  },
  SILVER: {
    bg: "bg-slate-50",
    border: "border-slate-300",
    iconBg: "bg-slate-600 text-white",
  },
  GOLD: {
    bg: "bg-yellow-50/80",
    border: "border-yellow-300",
    iconBg: "bg-amber-500 text-white",
  },
  PLATINUM: {
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    iconBg: "bg-[#2D6A4F] text-white",
  },
  EMERALD: {
    bg: "bg-gradient-to-br from-emerald-50 to-teal-50",
    border: "border-[#1B4332]/40",
    iconBg: "bg-[#1B4332] text-emerald-300",
  },
};

export function BadgeShowcase({
  title,
  subtitle,
  badges,
}: {
  title: string;
  subtitle: string;
  badges: SustainabilityBadge[];
}) {
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <h3 className="text-lg font-extrabold text-[#1B4332] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#E76F51]" />
            {title}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-100 text-[#1B4332] text-xs font-extrabold self-start">
          {unlockedCount} / {badges.length} Unlocked
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {badges.map((b) => {
          const style = TIER_STYLES[b.tier];
          return (
            <div
              key={b.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between transition-all ${
                b.unlocked
                  ? `${style.bg} ${style.border} shadow-sm`
                  : "bg-gray-50/70 border-gray-200 opacity-75"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      b.unlocked ? style.iconBg : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    {b.unlocked ? (
                      <Award className="w-5 h-5" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      b.unlocked
                        ? "bg-white text-[#1B4332] border border-emerald-200"
                        : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {b.tier}
                  </span>
                </div>

                <h4 className="font-extrabold text-sm text-gray-900">
                  {b.title}
                </h4>
                <p className="text-[11px] text-gray-600 mt-1 leading-snug">
                  {b.description}
                </p>
              </div>

              <div className="mt-4 pt-2.5 border-t border-black/5">
                <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                  <span className="text-gray-600">{b.requirementLabel}</span>
                  {b.unlocked && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </div>
                <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.unlocked ? "bg-[#2D6A4F]" : "bg-[#E76F51]"
                    }`}
                    style={{ width: `${b.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
