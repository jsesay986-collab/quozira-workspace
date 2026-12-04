"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, Trash2 } from "lucide-react";
import {
  deleteEmployeeSchedule,
} from "@/app/actions/schedule";
import { ShiftForm, type EditableShift } from "@/app/(workspace)/schedule/shift-form";

export type ScheduleEntry = EditableShift & { employeeName: string };

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getLocalMonth(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

export function MonthlySchedule({
  shifts,
  employees,
  canManage,
  initialMonth,
  initialSelectedDate,
}: {
  shifts: ScheduleEntry[];
  employees: Array<{ profileId: string; name: string; email: string }>;
  canManage: boolean;
  initialMonth: string;
  initialSelectedDate: string;
}) {
  const [monthKey, setMonthKey] = useState(initialMonth);
  const [selectedDate, setSelectedDate] = useState(initialSelectedDate);
  const month = getLocalMonth(monthKey);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(month);
  const startOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const todayKey = toDateKey(new Date());
  const monthDays = Array.from({ length: daysInMonth }, (_, index) => {
    const dateKey = toDateKey(new Date(year, monthIndex, index + 1));
    return {
      dateKey,
      day: index + 1,
      count: shifts.filter((shift) => toDateKey(new Date(shift.startsAt)) === dateKey).length,
    };
  });
  const selectedShifts = shifts
    .filter((shift) => toDateKey(new Date(shift.startsAt)) === selectedDate)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const selectedDateLabel = new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  function moveMonth(amount: number) {
    const nextMonth = new Date(year, monthIndex + amount, 1);
    setMonthKey(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`);
    setSelectedDate(toDateKey(nextMonth));
  }

  return (
    <section className="rounded-xl border border-[#e1e8ef] bg-white p-4 shadow-sm md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#102a43]">{monthLabel}</h2>
          <p className="mt-1 text-sm text-[#627d98]">Select a day to see shift hours and assignments.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d9e2ec] text-[#486581] hover:bg-[#f8fafb]"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setMonthKey(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
              setSelectedDate(toDateKey(now));
            }}
            className="h-9 rounded-lg border border-[#d9e2ec] px-3 text-sm font-semibold text-[#486581] hover:bg-[#f8fafb]"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#d9e2ec] text-[#486581] hover:bg-[#f8fafb]"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-l border-t border-[#e1e8ef]">
        {weekdays.map((weekday) => (
          <div
            key={weekday}
            className="border-b border-r border-[#e1e8ef] bg-[#f8fafb] py-2 text-center text-xs font-semibold text-[#627d98]"
          >
            {weekday}
          </div>
        ))}
        {Array.from({ length: startOffset }, (_, index) => (
          <div key={`empty-${index}`} aria-hidden="true" className="min-h-16 border-b border-r border-[#e1e8ef] bg-[#fafcfd] sm:min-h-20" />
        ))}
        {monthDays.map(({ day, dateKey, count }) => (
          <button
            key={dateKey}
            type="button"
            aria-label={`${dateKey}${count ? `, ${count} shift${count === 1 ? "" : "s"}` : ""}`}
            aria-pressed={selectedDate === dateKey}
            onClick={() => setSelectedDate(dateKey)}
            className={`min-h-16 border-b border-r border-[#e1e8ef] p-1.5 text-left transition hover:bg-[#f0fbf8] sm:min-h-20 sm:p-2 ${
              selectedDate === dateKey ? "bg-[#edfaf7]" : "bg-white"
            }`}
          >
            <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm ${
              dateKey === todayKey ? "bg-[#087f71] font-bold text-white" : "text-[#334e68]"
            }`}>
              {day}
            </span>
            {count > 0 && (
              <span className="mt-1 block truncate text-[10px] font-semibold text-[#087f71] sm:text-xs">
                {count} shift{count === 1 ? "" : "s"}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-5 border-t border-[#edf1f5] pt-4">
        <h3 className="font-bold text-[#102a43]">{selectedDateLabel}</h3>
        {selectedShifts.length === 0 ? (
          <p className="mt-3 text-sm text-[#627d98]">No shifts scheduled for this day.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#edf1f5]">
            {selectedShifts.map((shift) => (
              <li key={shift.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-[#102a43]">{shift.title}</h4>
                    {canManage && <p className="mt-1 text-sm text-[#627d98]">{shift.employeeName}</p>}
                    {shift.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-[#627d98]">{shift.notes}</p>}
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#486581]">
                    <Clock3 size={15} />
                    {new Date(shift.startsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                    {" – "}
                    {new Date(shift.endsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                  </p>
                </div>
                {canManage && (
                  <div className="mt-2">
                    <ShiftForm employees={employees} shift={shift} />
                    <form
                      action={deleteEmployeeSchedule}
                      onSubmit={(event) => {
                        if (!window.confirm(`Permanently remove "${shift.title}" from ${shift.employeeName}'s schedule?`)) {
                          event.preventDefault();
                        }
                      }}
                    >
                      <input type="hidden" name="scheduleId" value={shift.id} />
                      <button className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline">
                        <Trash2 size={14} />
                        Remove shift
                      </button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
