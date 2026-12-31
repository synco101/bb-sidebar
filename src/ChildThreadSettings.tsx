import {
  CHILD_THREAD_ICON_STYLES,
  CHILD_THREAD_SORT_DIRECTIONS,
  CHILD_THREAD_SORT_FIELDS,
  type ChildThreadIconStyle,
  type ChildThreadSortDirection,
  type ChildThreadSortField,
} from "./sidebar-settings";
import { CHILD_RECENT_HOURS, CHILD_RECENT_LIMITS } from "./RecentChildren";
import { SettingRow, SettingsSection, SettingsSelect, SwitchRow, type SettingsDraftSectionProps } from "./settings-ui";

const CHILD_SORT_FIELD_LABELS: Record<ChildThreadSortField, string> = {
  created: "Date created",
  activity: "Last activity",
};
const CHILD_ICON_STYLE_LABELS: Record<ChildThreadIconStyle, string> = {
  disc: "Colour circle",
  provider: "Provider icon",
};
const CHILD_SORT_DIRECTION_LABELS: Record<ChildThreadSortDirection, string> = {
  ascending: "Oldest first",
  descending: "Newest first",
};

const childRecentHoursLabel = (hours: number) =>
  hours === 0 ? "Hide at once" : hours < 72 ? `${hours} hours` : `${hours / 24} days`;
const childRecentLimitLabel = (limit: number) => (limit === 0 ? "No limit" : `Up to ${limit}`);
/** The offered choices, plus a stored value set some other way. */
const numberOptions = (choices: readonly number[], value: number, label: (value: number) => string) =>
  (choices.includes(value) ? choices : [...choices, value]).map((choice) => ({
    key: String(choice),
    title: label(choice),
  }));

export function ChildThreadSettings({ draft, update, status }: SettingsDraftSectionProps) {
  return (
    <SettingsSection title="Child threads" status={status}>
      <SwitchRow
        title="Show children that need attention"
        description="Keep children with a status visible while their list is collapsed."
        checked={draft.showRunningChildrenWhenCollapsed}
        onChange={(checked) => update("showRunningChildrenWhenCollapsed", checked)}
      />
      <SettingRow
        title="Keep finished children visible"
        description="After their last activity, while the list is collapsed. The limit never hides children that need attention."
        control={
          <div className="flex flex-wrap items-center justify-end gap-1 max-w-[52cqw]">
            <SettingsSelect
              label="Keep finished children for"
              value={String(draft.childRecentHours)}
              options={numberOptions(CHILD_RECENT_HOURS, draft.childRecentHours, childRecentHoursLabel)}
              onChange={(value) => update("childRecentHours", Number(value))}
            />
            {draft.childRecentHours > 0 ? (
              <SettingsSelect
                label="Finished children limit"
                value={String(draft.childRecentLimit)}
                options={numberOptions(CHILD_RECENT_LIMITS, draft.childRecentLimit, childRecentLimitLabel)}
                onChange={(value) => update("childRecentLimit", Number(value))}
              />
            ) : null}
          </div>
        }
      />
      <SwitchRow
        title="Show side chats as children"
        checked={draft.showSideChatsAsChildren}
        onChange={(checked) => update("showSideChatsAsChildren", checked)}
      />
      <SettingRow
        title="Order"
        description="Also used for subthreads in hover cards."
        control={
          <div className="flex flex-wrap items-center justify-end gap-1 max-w-[52cqw]">
            <SettingsSelect
              label="Child threads sort field"
              value={draft.childSortField}
              options={CHILD_THREAD_SORT_FIELDS.map((key) => ({ key, title: CHILD_SORT_FIELD_LABELS[key] }))}
              onChange={(value) => update("childSortField", value)}
            />
            <SettingsSelect
              label="Child threads sort direction"
              value={draft.childSortDirection}
              options={CHILD_THREAD_SORT_DIRECTIONS.map((key) => ({ key, title: CHILD_SORT_DIRECTION_LABELS[key] }))}
              onChange={(value) => update("childSortDirection", value)}
            />
          </div>
        }
      />
      <SettingRow
        title="Icon"
        description="With provider icons, a parent's badge shows each agent once."
        control={
          <SettingsSelect
            label="Child thread icon"
            value={draft.childIconStyle}
            options={CHILD_THREAD_ICON_STYLES.map((key) => ({ key, title: CHILD_ICON_STYLE_LABELS[key] }))}
            onChange={(value) => update("childIconStyle", value)}
          />
        }
      />
    </SettingsSection>
  );
}
