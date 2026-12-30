import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { TimeSlot } from "../domain/models";
import { contentTheme as theme } from "../design-system/classic";
import { tactile } from "../design-system/interaction";
import { freeSeats, seatsLabel } from "../services/slots/slotService";
import { Icon } from "./ui";
import { ScheduleDaysTrack } from "./ScheduleDaysTrack";

const weekdays = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export function ScheduleCapacity({ total }: { total: number }) {
  return <Text
    testID="schedule-capacity"
    accessibilityLabel={`${total} ${total === 1 ? "cupo disponible" : "cupos disponibles"} en el día seleccionado`}
    accessibilityLiveRegion="polite"
    style={[styles.capacity, total === 0 && styles.noCapacity]}
  >{total} {total === 1 ? "cupo" : "cupos"}</Text>;
}

/** Presents only the existing, filtered server agenda; never creates dates or slots. */
export function ScheduleSlotPicker<T extends TimeSlot>({
  dates, date, slots, selectedSlotId, onDateChange, onSelect,
}: {
  dates: readonly string[];
  date?: string;
  slots: readonly T[];
  selectedSlotId?: string;
  onDateChange(date: string): void;
  onSelect(slot: T): void;
}) {
  const [width, setWidth] = useState(0);
  const dayWidth = Math.max(76, Math.min(116, (width - 36) / 4));
  const dailySlots = slots.filter(slot => slot.date === date)
    .slice().sort((a, b) => a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime));
  const month = date ? new Date(`${date}T12:00:00`).toLocaleDateString("es-EC", { month: "long", year: "numeric" }) : "";
  return <View style={styles.picker} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {!!dates.length && <>
      <Text style={styles.month}>{month}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Fecha del servicio">
        <ScheduleDaysTrack itemWidth={dayWidth} viewportWidth={width} selectedIndex={dates.indexOf(date ?? "")}>
          {dates.map(day => {
            const selected = day === date;
            const local = new Date(`${day}T12:00:00`);
            return <Pressable
              key={day}
              accessibilityRole="radio"
              accessibilityLabel={day}
              accessibilityHint={local.toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => { tactile("selection"); onDateChange(day); }}
              style={({ pressed }) => [styles.day, { width: dayWidth }, selected && styles.selectedDay, pressed && styles.pressed]}
            >
              <Text style={[styles.weekday, selected && styles.selectedDayText]}>{weekdays[local.getDay()]}</Text>
              <Text style={[styles.dayNumber, selected && styles.selectedDayText]}>{local.getDate()}</Text>
            </Pressable>;
          })}
        </ScheduleDaysTrack>
      </View>
    </>}
    <View accessibilityRole="radiogroup" accessibilityLabel="Franjas horarias" style={styles.slots}>
      {dailySlots.map(slot => {
        const seats = freeSeats(slot), available = seats > 0, selected = selectedSlotId === slot.id;
        const range = `${slot.startTime} - ${slot.endTime}`;
        return <Pressable
          key={slot.id}
          accessibilityRole="radio"
          accessibilityLabel={`${slot.date} · ${range}`}
          accessibilityHint={available ? seatsLabel(seats) : "Completo"}
          accessibilityState={{ checked: selected, disabled: !available }}
          aria-checked={selected}
          disabled={!available}
          onPress={() => { tactile("selection"); onSelect(slot); }}
          style={({ pressed }) => [
            styles.slot, { flexBasis: width >= 320 ? "47%" : "100%" },
            selected && styles.selectedSlot, !available && styles.fullSlot, pressed && styles.pressed,
          ]}
        >
          <View style={styles.slotCopy}>
            <Text style={[styles.range, width >= 460 && styles.largeRange, !available && styles.fullText]}>{range}</Text>
            {!available && <Text style={styles.fullText}>Completo</Text>}
          </View>
          <Icon name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={available ? theme.colors.primary : theme.colors.disabled} />
        </Pressable>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  picker: { gap: 16 },
  month: { ...theme.typography.caption, color: theme.colors.muted, textTransform: "capitalize" },
  capacity: {
    ...theme.typography.caption, fontSize: 14, lineHeight: 20,
    color: theme.colors.greenText, backgroundColor: theme.colors.greenSurface,
    borderWidth: 1, borderColor: theme.colors.greenBorder, borderRadius: theme.radius.pill,
    paddingHorizontal: 12, paddingVertical: 2,
  },
  noCapacity: { color: theme.colors.muted, backgroundColor: theme.colors.surfaceLow, borderColor: theme.colors.border },
  day: {
    minHeight: 84, paddingHorizontal: 8, paddingVertical: 12, gap: 4,
    flexShrink: 0, alignItems: "center", justifyContent: "center",
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 22,
  },
  selectedDay: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  weekday: { ...theme.typography.body, fontSize: 16, fontWeight: "600", color: theme.colors.muted },
  dayNumber: { ...theme.typography.display, fontSize: 26, lineHeight: 32, fontWeight: "500", color: theme.colors.text },
  selectedDayText: { color: theme.colors.onPrimary },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  slot: {
    flexGrow: 1, minHeight: 60, paddingHorizontal: 12, paddingVertical: 14,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8,
    borderWidth: 1, borderColor: theme.colors.border, borderRadius: 16, backgroundColor: theme.colors.surface,
  },
  slotCopy: { flexShrink: 1, gap: 4 },
  range: { ...theme.typography.mono, fontSize: 14, lineHeight: 20, color: theme.colors.text },
  largeRange: { fontSize: 18, lineHeight: 24 },
  selectedSlot: { borderColor: theme.colors.focus, backgroundColor: theme.colors.infoSoft },
  fullSlot: { backgroundColor: theme.colors.surfaceLow },
  fullText: { ...theme.typography.caption, color: theme.colors.disabled },
  pressed: { opacity: 0.8 },
});
