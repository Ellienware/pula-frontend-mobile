import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';

interface DepartureTimePickerProps {
  /** Currently selected departure instant. */
  value: Date;
  onChange: (next: Date) => void;
}

const DAY_COUNT = 7;
const TIME_SLOTS = buildTimeSlots();

function buildTimeSlots(): { hour: number; minute: number }[] {
  // Every 30 minutes, 05:00–22:30 — covers realistic taxi/ride departure
  // hours without making the picker absurdly long.
  const slots: { hour: number; minute: number }[] = [];
  for (let hour = 5; hour <= 22; hour++) {
    slots.push({ hour, minute: 0 });
    if (hour !== 22) slots.push({ hour, minute: 30 });
  }
  return slots;
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * A plain-RN day + time-slot picker for scheduling a ride's departure.
 * Deliberately avoids @react-native-community/datetimepicker (a native
 * module) so this doesn't require a native rebuild or config-plugin setup —
 * it's a real, deliberate choice by the person, just not the OS-native
 * wheel/calendar UI.
 */
export function DepartureTimePicker({ value, onChange }: DepartureTimePickerProps) {
  const today = useMemo(() => startOfDay(new Date()), []);
  const days = useMemo(
    () => Array.from({ length: DAY_COUNT }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)),
    [today],
  );

  function selectDay(day: Date) {
    const next = new Date(value);
    next.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
    onChange(next);
  }

  function selectTime(hour: number, minute: number) {
    const next = new Date(value);
    next.setHours(hour, minute, 0, 0);
    onChange(next);
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
        {days.map((day) => {
          const selected = isSameDay(day, value);
          const label = isSameDay(day, today)
            ? 'Today'
            : day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
          return (
            <Pressable accessibilityRole="button" key={day.toISOString()} onPress={() => selectDay(day)} style={[styles.dayChip, selected && styles.dayChipSelected]}>
              <Text style={[styles.dayChipText, selected && styles.dayChipTextSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeRow}>
        {TIME_SLOTS.map(({ hour, minute }) => {
          const selected = value.getHours() === hour && value.getMinutes() === minute;
          const label = new Date(2000, 0, 1, hour, minute).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
          return (
            <Pressable accessibilityRole="button" key={`${hour}:${minute}`} onPress={() => selectTime(hour, minute)} style={[styles.timeChip, selected && styles.timeChipSelected]}>
              <Text style={[styles.timeChipText, selected && styles.timeChipTextSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.summary}>
        Departs {value.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} at{' '}
        {value.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dayRow: {
    gap: spacing[2],
    paddingVertical: spacing[2],
  },
  dayChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    backgroundColor: colors.card,
  },
  dayChipSelected: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  dayChipText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.ink,
  },
  dayChipTextSelected: {
    color: colors.white,
  },
  timeRow: {
    gap: spacing[2],
    paddingVertical: spacing[2],
  },
  timeChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    backgroundColor: colors.card,
  },
  timeChipSelected: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  timeChipText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.ink,
  },
  timeChipTextSelected: {
    color: colors.ink,
  },
  summary: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[2],
  },
});
