import { TxContext } from "../../shared/index.js";
import { Settings, UpdateSettingsInput } from "./settings.validation.js";

export interface SettingsRepository {
  get(tx?: TxContext): Promise<Settings>;
  update(input: UpdateSettingsInput, tx?: TxContext): Promise<Settings>;
}

