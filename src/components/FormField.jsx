export default function FormField({ label, required, hint, badge, children }) {
  return (
    <div className="mb-6">
      {label && (
        <div className="flex items-center justify-between mb-2">
          <label className="block text-base font-semibold">
            {label} {required && <span className="text-danger">*</span>}
          </label>
          {badge}
        </div>
      )}
      {children}
      {hint && <p className="mt-1.5 text-sm text-gray-500 text-right">{hint}</p>}
    </div>
  );
}