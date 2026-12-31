import { ArchiveSettings } from "./ArchiveShelf";
import { SettingsSection, SwitchRow, type SettingsDraftSectionProps } from "./settings-ui";

/** Fork: the Archived shelf switch and the bulk archive. */
export function ArchivingSettings({ draft, update, status }: SettingsDraftSectionProps) {
  return (
    <SettingsSection title="Archiving" status={status}>
      <SwitchRow
        title="Archived shelf"
        description="Show archived threads with restore controls and add archive buttons to settled threads."
        checked={draft.archivedShelfEnabled}
        onChange={(checked) => update("archivedShelfEnabled", checked)}
      />
      <ArchiveSettings />
    </SettingsSection>
  );
}
