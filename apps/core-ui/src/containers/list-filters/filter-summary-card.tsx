type FilterSummaryCardProps = {
  label: string;
  value?: string;
  placeholder: string;
  onClick: () => void;
};

export const FilterSummaryCard = ({
  label,
  value,
  placeholder,
  onClick,
}: FilterSummaryCardProps) => {
  return (
    <div
      className="border rounded-md p-4 cursor-pointer hover:bg-accent transition-colors"
      onClick={onClick}
    >
      <h3 className="text-sm font-medium">{label}</h3>
      <p className="text-xs text-muted-foreground mt-1">
        {value || placeholder}
      </p>
    </div>
  );
};
