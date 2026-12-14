type DateRangeFilterProps = {
  createdFrom: string;
  createdTo: string;
  fromLabel: string;
  toLabel: string;
  onCreatedFromChange: (value: string) => void;
  onCreatedToChange: (value: string) => void;
};

export default function DateRangeFilter({
  createdFrom,
  createdTo,
  fromLabel,
  toLabel,
  onCreatedFromChange,
  onCreatedToChange,
}: DateRangeFilterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-700">
        <span className="shrink-0 font-medium text-neutral-500">{fromLabel}</span>
        <input
          type="date"
          value={createdFrom}
          onChange={(event) => onCreatedFromChange(event.target.value)}
          className="bg-transparent text-sm font-medium text-neutral-900 outline-none"
        />
      </label>

      <label className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-700">
        <span className="shrink-0 font-medium text-neutral-500">{toLabel}</span>
        <input
          type="date"
          value={createdTo}
          onChange={(event) => onCreatedToChange(event.target.value)}
          className="bg-transparent text-sm font-medium text-neutral-900 outline-none"
        />
      </label>
    </div>
  );
}
