import { setFieldConfigs } from "@/lib/storage";
import type { FieldConfig } from "@/lib/types";

interface Props {
  fields: FieldConfig[];
  onChange: (fields: FieldConfig[]) => void;
}

const GROUPS: { label: string; keys: string[] }[] = [
  { label: "Core Info", keys: ["businessName", "rating", "reviewCount", "category"] },
  { label: "Contact",   keys: ["address", "phone", "website", "email"] },
  { label: "Details",   keys: ["openingHours", "priceRange", "description", "photosCount"] },
  { label: "Location",  keys: ["mapsUrl", "latLng"] },
];

export function FieldToggles({ fields, onChange }: Props) {
  const fieldMap = Object.fromEntries(fields.map(f => [f.key, f]));
  const enabledCount = fields.filter(f => f.enabled).length;

  const toggle = async (key: string) => {
    const updated = fields.map(f => f.key === key ? { ...f, enabled: !f.enabled } : f);
    onChange(updated);
    await setFieldConfigs(updated);
  };

  const toggleAll = async () => {
    const allEnabled = enabledCount === fields.length;
    const updated    = fields.map(f => ({ ...f, enabled: !allEnabled }));
    onChange(updated);
    await setFieldConfigs(updated);
  };

  return (
    <div className="bg-slate-800 rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Fields to Scrape</h3>
        <button
          onClick={toggleAll}
          className="text-xs text-slate-400 hover:text-emerald-400 transition-colors"
        >
          {enabledCount === fields.length ? "Deselect all" : "Select all"}
        </button>
      </div>

      {GROUPS.map(group => (
        <div key={group.label}>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1.5 font-medium">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.keys.map(key => {
              const field = fieldMap[key];
              if (!field) return null;
              return (
                <button
                  key={key}
                  onClick={() => toggle(key)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-700/60 transition-colors group"
                  title={field.description}
                >
                  <span className={`text-xs transition-colors ${
                    field.enabled ? "text-slate-200" : "text-slate-500"
                  }`}>
                    {field.label}
                  </span>
                  {/* Toggle switch */}
                  <div className={`w-8 h-4 rounded-full transition-colors relative flex-shrink-0 ${
                    field.enabled ? "bg-emerald-500" : "bg-slate-600"
                  }`}>
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${
                      field.enabled ? "translate-x-4" : "translate-x-0.5"
                    }`} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <p className="text-xs text-slate-600 text-center pt-1">
        {enabledCount} of {fields.length} fields selected
      </p>
    </div>
  );
}
