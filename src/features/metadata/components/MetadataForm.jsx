import { useEffect, useState } from "react";
import FormField from "../../../components/FormField";
import TagInput from "../../../components/TagInput";
import AiSuggestedBadge from "../../../components/AiSuggestedBadge";
import * as datasetsApi from "../../datasets/hooks/datasetsApi";

const DATA_FORMATS = [
  "CSV",
  "TSV / Tab-separated values",
  "JSON",
  "JSONL / Newline-delimited JSON",
  "Excel (.xlsx, .xls)",
  "HDF5",
  "NetCDF",
  "Parquet",
  "XML",
  "SQLite / Database files",
  "MATLAB (.mat)",
  "RData / RDS",
  "GeoJSON / Shapefile",
  "Images (JPEG, PNG, TIFF, etc.)",
  "Audio (WAV, MP3, FLAC, etc.)",
  "Video (MP4, AVI, etc.)",
  "PDF / Document files",
  "Plain text / Markdown",
  "ZIP / Compressed archives",
  "Other",
];

const CHARACTERISTICS = [
  "Tabular",
  "Multivariate",
  "Time-Series",
  "Spatial / GIS",
  "Sequential",
  "Textual",
  "Image",
  "Spatiotemporal",
  "Other",
];

export default function MetadataForm({
  initialValues = {},
  onNext,
  onBack,
  isSubmitting = false,
  submitError = null,
  aiSuggestedFields = {},
  isReadOnly = false,
}) {
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(initialValues.category_id || "");
  const [otherCategory, setOtherCategory] = useState(initialValues.other_category || "");
  const [suggestions, setSuggestions] = useState([]);
  const [isSearchingSuggestions, setIsSearchingSuggestions] = useState(false);
  const [selectedSuggestionNote, setSelectedSuggestionNote] = useState("");
  const [keywords, setKeywords] = useState(initialValues.keywords || []);
  const [dataFormats, setDataFormats] = useState(initialValues.dataFormats || []);
  const [characteristics, setCharacteristics] = useState(initialValues.characteristics || []);

  useEffect(() => {
    if (initialValues.keywords && Array.isArray(initialValues.keywords)) {
      setKeywords(initialValues.keywords);
    }
    if (initialValues.dataFormats && Array.isArray(initialValues.dataFormats)) {
      setDataFormats(initialValues.dataFormats);
    }
    if (initialValues.characteristics && Array.isArray(initialValues.characteristics)) {
      setCharacteristics(initialValues.characteristics);
    }
    if (initialValues.category_id) setCategoryId(initialValues.category_id);
    if (initialValues.other_category) setOtherCategory(initialValues.other_category);
    if (initialValues.instancesRepresent !== undefined) setInstancesRepresent(initialValues.instancesRepresent || "");
    if (initialValues.collectionMethod !== undefined) setCollectionMethod(initialValues.collectionMethod || "");
    if (initialValues.preprocessingSteps !== undefined) setPreprocessingSteps(initialValues.preprocessingSteps || "");
  }, [
    initialValues.keywords,
    initialValues.dataFormats,
    initialValues.characteristics,
    initialValues.category_id,
    initialValues.other_category,
    initialValues.instancesRepresent,
    initialValues.collectionMethod,
    initialValues.preprocessingSteps,
  ]);

  // Tabular-specific — only shown when "Tabular" is selected
  const [numInstances, setNumInstances] = useState(initialValues.numInstances || "");
  const [numFeatures, setNumFeatures] = useState(initialValues.numFeatures || "");
  const [includesHeaderRow, setIncludesHeaderRow] = useState(initialValues.includesHeaderRow || false);
  const [hasMissingValues, setHasMissingValues] = useState(initialValues.hasMissingValues || false);

  // Always-visible additional fields
  const [instancesRepresent, setInstancesRepresent] = useState(initialValues.instancesRepresent || "");
  const [collectionMethod, setCollectionMethod] = useState(initialValues.collectionMethod || "");
  const [recommendedSplits, setRecommendedSplits] = useState(initialValues.recommendedSplits || "");
  const [sensitiveData, setSensitiveData] = useState(initialValues.sensitiveData || "");
  const [preprocessingSteps, setPreprocessingSteps] = useState(initialValues.preprocessingSteps || "");
  const [citationNotes, setCitationNotes] = useState(initialValues.citationNotes || "");

  const [localError, setLocalError] = useState("");

  const isTabular = characteristics.includes("Tabular");

  useEffect(() => {
    let isMounted = true;
    Promise.allSettled([
      datasetsApi.listCategories(),
    ]).then(([catsRes]) => {
      if (!isMounted) return;
      if (catsRes.status === "fulfilled") {
        setCategories(Array.isArray(catsRes.value) ? catsRes.value : []);
      }
    });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (categoryId !== "__other__" || !otherCategory.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearchingSuggestions(true);
      try {
        const results = await datasetsApi.getCategorySuggestions(otherCategory.trim());
        setSuggestions(Array.isArray(results) ? results : []);
      } catch (err) {
        console.warn("Error fetching category suggestions:", err);
        setSuggestions([]);
      } finally {
        setIsSearchingSuggestions(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [categoryId, otherCategory]);

  const toggleCheckbox = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const selectedCategory = categories.find((c) => String(c.id) === String(categoryId));

  const sensitiveColsHint =
    aiSuggestedFields?.sensitive_data_hint?.value ||
    aiSuggestedFields?.sensitiveDataHint?.value ||
    initialValues?.sensitiveDataHint ||
    [];

  const [isAddingCategory, setIsAddingCategory] = useState(false);

  const handleCreateAndSelectCategory = async () => {
    const name = otherCategory.trim();
    if (!name) return;

    setIsAddingCategory(true);
    try {
      let created = null;
      try {
        created = await datasetsApi.createAdminCategory({ name });
      } catch {
        try {
          created = await datasetsApi.proposeCategoryRequest(name);
        } catch {
          // Fallback to local
        }
      }

      const newId = created?.id || created?.category_id || `custom-${Date.now()}`;
      const newCategoryObj = { id: newId, name: created?.name || name };

      // Add to categories list if not present
      setCategories((prev) => {
        const exists = prev.some(
          (c) => String(c.id) === String(newId) || c.name.toLowerCase() === name.toLowerCase()
        );
        if (exists) return prev;
        return [...prev, newCategoryObj];
      });

      // Select it in the dropdown
      setCategoryId(newId);
      setOtherCategory("");
      setSuggestions([]);
      setSelectedSuggestionNote(`Added "${name}" to category list and selected.`);
    } catch (err) {
      console.warn("Failed to create category on backend:", err);
      const fallbackId = `custom-${Date.now()}`;
      setCategories((prev) => [...prev, { id: fallbackId, name }]);
      setCategoryId(fallbackId);
      setOtherCategory("");
      setSuggestions([]);
      setSelectedSuggestionNote(`Added "${name}" to category list and selected.`);
    } finally {
      setIsAddingCategory(false);
    }
  };

  const handleSelectSuggestion = (sug) => {
    const existing = categories.find(
      (c) => String(c.id) === String(sug.id) || c.name.toLowerCase() === (sug.name || "").toLowerCase()
    );
    if (existing) {
      setCategoryId(existing.id);
    } else {
      setCategories((prev) => [...prev, { id: sug.id, name: sug.name }]);
      setCategoryId(sug.id);
    }
    setOtherCategory("");
    setSuggestions([]);
    setSelectedSuggestionNote(`Selected existing category: "${sug.name}"`);
  };

  const handleContinue = async (e) => {
    e.preventDefault();
    const useOtherCategory = categoryId === "__other__";
    const resolvedOtherCategory = useOtherCategory ? otherCategory.trim() : "";
    const resolvedCategoryId = useOtherCategory ? "" : categoryId;

    if (!resolvedCategoryId && !resolvedOtherCategory) {
      setLocalError("Please select a category or describe a new one.");
      return;
    }
    if (keywords.length < 1) {
      setLocalError("Please add at least one keyword.");
      return;
    }
    setLocalError("");
    await onNext({
      category_id: resolvedCategoryId,
      other_category: resolvedOtherCategory,
      categoryName: useOtherCategory ? resolvedOtherCategory : selectedCategory?.name || "",
      keywords,
      dataFormats,
      characteristics,
      // Tabular-specific (cleared when Tabular is not selected)
      numInstances: isTabular ? numInstances : "",
      numFeatures: isTabular ? numFeatures : "",
      includesHeaderRow: isTabular ? includesHeaderRow : false,
      hasMissingValues: isTabular ? hasMissingValues : false,
      // Always-visible additional fields
      instancesRepresent,
      collectionMethod,
      recommendedSplits,
      sensitiveData,
      preprocessingSteps,
      citationNotes,
    });
  };

  const inputClass = "w-full px-4 py-3 border border-[#E3E1DA] rounded-md text-sm bg-[#F7F6F2] focus:outline-none focus:border-navy";
  const sectionClass = "my-9 pt-6 border-t border-[#E3E1DA]";
  const sectionTitleClass = "text-xl font-serif font-bold text-[#0B1526] mb-2";
  const checkboxLabelClass = "flex items-center gap-2 text-sm";

  return (
    <form className="bg-white border border-[#E3E1DA] shadow-lg rounded-lg p-10" onSubmit={handleContinue}>
      <h2 className="text-xl font-serif font-bold text-[#0B1526] mb-2">Metadata Entry</h2>
      <p className="text-sm text-gray-500 mb-8">
        Provide technical details and characteristics to help other researchers find and use your dataset.
      </p>

      {/* ── Core Metadata ── */}
      <section className={sectionClass}>
        <h2 className={sectionTitleClass}>Core Metadata</h2>
        <div className="grid grid-cols-2 gap-6">
          <FormField
            label="Category"
            required
            badge={
              (aiSuggestedFields?.category?.suggested || aiSuggestedFields?.categoryId?.suggested) && (
                <AiSuggestedBadge
                  evidence={aiSuggestedFields?.category?.evidence || aiSuggestedFields?.categoryId?.evidence}
                />
              )
            }
          >
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSelectedSuggestionNote("");
              }}
              className={inputClass}
            >
              <option value="">Select category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="__other__">Other (suggest or create a new category)</option>
            </select>
          </FormField>
        </div>

        {categoryId === "__other__" && (
          <div className="mt-4 space-y-3">
            <FormField label="New Category Name" required>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={otherCategory}
                  onChange={(e) => {
                    setOtherCategory(e.target.value);
                    setSelectedSuggestionNote("");
                  }}
                  placeholder="e.g., Computational Linguistics"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleCreateAndSelectCategory}
                  disabled={!otherCategory.trim() || isAddingCategory}
                  className="shrink-0 px-4 py-3 bg-gold hover:bg-gold-dark text-white rounded-md text-xs font-semibold disabled:opacity-50 transition shadow-2xs cursor-pointer flex items-center justify-center gap-1.5"
                  title="Add directly to available category list"
                >
                  {isAddingCategory ? "Adding…" : "+ Add Category"}
                </button>
              </div>
            </FormField>

            {isSearchingSuggestions && (
              <p className="text-xs text-gray-500 italic">Searching existing categories…</p>
            )}

            {suggestions.length > 0 && (
              <div className="bg-[#F8FAFC] border border-blue-200 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-navy uppercase tracking-wider">
                  Similar existing categories found:
                </p>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {suggestions.map((sug) => (
                    <div
                      key={sug.id || sug.name}
                      className="flex items-center justify-between gap-3 p-2 bg-white rounded border border-gray-200 hover:border-navy transition-colors text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-gray-800">{sug.name}</span>
                        {sug.score !== undefined && (
                          <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 font-mono">
                            {typeof sug.score === "number" ? `${Math.round(sug.score > 1 ? sug.score : sug.score * 100)}% match` : sug.score}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectSuggestion(sug)}
                        className="shrink-0 text-xs px-2.5 py-1 bg-navy text-white rounded hover:bg-navy-dark transition-colors font-medium"
                      >
                        Use this suggestion
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-blue-100 text-xs text-gray-500">
                  <span>Want to keep your custom name anyway?</span>
                  <button
                    type="button"
                    onClick={handleCreateAndSelectCategory}
                    disabled={isAddingCategory}
                    className="text-gold hover:text-gold-dark font-semibold underline ml-2"
                  >
                    Add &ldquo;{otherCategory.trim()}&rdquo; as new
                  </button>
                </div>
              </div>
            )}

            {!isSearchingSuggestions && suggestions.length === 0 && otherCategory.trim() && (
              <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800">
                <span>✓ No matching category found. Ready to add <strong>&ldquo;{otherCategory.trim()}&rdquo;</strong>.</span>
                <button
                  type="button"
                  onClick={handleCreateAndSelectCategory}
                  disabled={isAddingCategory}
                  className="ml-3 font-bold text-emerald-900 underline hover:no-underline"
                >
                  Add Now
                </button>
              </div>
            )}
          </div>
        )}

        {selectedSuggestionNote && (
          <p className="mt-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded p-2">
            ✓ {selectedSuggestionNote}
          </p>
        )}


        <TagInput
          label="Keywords / Tags"
          required
          badge={
            (aiSuggestedFields?.keywords?.suggested || aiSuggestedFields?.keywords) && (
              <AiSuggestedBadge evidence={aiSuggestedFields?.keywords?.evidence} />
            )
          }
          tags={keywords}
          onChange={setKeywords}
          placeholder="+ Add keyword"
        />
        <p className="-mt-4 mb-6 text-sm text-gray-500">At least 3 keywords recommended. Press Enter to add a tag.</p>

        <FormField
          label="Data Format (Select all that apply)"
          required
          badge={
            (aiSuggestedFields?.dataFormats?.suggested || aiSuggestedFields?.data_format?.suggested) && (
              <AiSuggestedBadge
                evidence={aiSuggestedFields?.dataFormats?.evidence || aiSuggestedFields?.data_format?.evidence}
              />
            )
          }
        >
          <div className="grid grid-cols-3 gap-3">
            {DATA_FORMATS.map((f) => (
              <label key={f} className={checkboxLabelClass}>
                <input
                  type="checkbox"
                  className="w-4 h-4 shrink-0"
                  checked={dataFormats.includes(f)}
                  onChange={() => toggleCheckbox(dataFormats, setDataFormats, f)}
                />
                {f}
              </label>
            ))}
          </div>
        </FormField>
      </section>

      {/* ── Dataset Characteristics ── */}
      <section className={sectionClass}>
        <h2 className={sectionTitleClass}>Dataset Characteristics</h2>

        <FormField
          label="Dataset Characteristics (Optional)"
          badge={
            (aiSuggestedFields?.characteristics?.suggested || aiSuggestedFields?.dataset_characteristics?.suggested) && (
              <AiSuggestedBadge
                evidence={aiSuggestedFields?.characteristics?.evidence || aiSuggestedFields?.dataset_characteristics?.evidence}
              />
            )
          }
        >
          <div className="grid grid-cols-3 gap-3">
            {CHARACTERISTICS.map((c) => (
              <label key={c} className={checkboxLabelClass}>
                <input
                  type="checkbox"
                  className="w-4 h-4 shrink-0"
                  checked={characteristics.includes(c)}
                  onChange={() => toggleCheckbox(characteristics, setCharacteristics, c)}
                />
                {c}
              </label>
            ))}
          </div>
        </FormField>

        {/* Tabular-specific — only visible when "Tabular" is checked */}
        {isTabular && (
          <div className="mt-6 p-5 border border-[#E3E1DA] rounded-lg bg-[#FBFAF7]">
            <p className="text-sm font-semibold text-[#0B1526] mb-4">Tabular Dataset Details</p>

            <div className="grid grid-cols-2 gap-6 mb-4">
              <FormField label="Number of Instances (Rows)">
                <input
                  type="number"
                  value={numInstances}
                  onChange={(e) => setNumInstances(e.target.value)}
                  placeholder="e.g., 50000"
                  className={inputClass}
                  min="0"
                />
              </FormField>
              <FormField label="Number of Features / Variables">
                <input
                  type="number"
                  value={numFeatures}
                  onChange={(e) => setNumFeatures(e.target.value)}
                  placeholder="e.g., 25"
                  className={inputClass}
                  min="0"
                />
              </FormField>
            </div>

            <div className="flex gap-8">
              <label className={checkboxLabelClass}>
                <input
                  type="checkbox"
                  className="w-4 h-4"
                  checked={includesHeaderRow}
                  onChange={(e) => setIncludesHeaderRow(e.target.checked)}
                />
                Data has a header row
              </label>
              <label className={checkboxLabelClass}>
                <input
                  type="checkbox"
                  className="w-4 h-4"
                  checked={hasMissingValues}
                  onChange={(e) => setHasMissingValues(e.target.checked)}
                />
                Data has missing values
              </label>
            </div>
          </div>
        )}
      </section>

      {/* ── Additional Metadata ── */}
      <section className={sectionClass}>
        <h2 className={sectionTitleClass}>Additional Metadata</h2>

        <FormField
          label="What do the instances represent? (Optional)"
          badge={
            (aiSuggestedFields?.instancesRepresent?.suggested || aiSuggestedFields?.instances_represent?.suggested) && (
              <AiSuggestedBadge
                evidence={aiSuggestedFields?.instancesRepresent?.evidence || aiSuggestedFields?.instances_represent?.evidence}
              />
            )
          }
        >
          <textarea
            value={instancesRepresent}
            onChange={(e) => setInstancesRepresent(e.target.value)}
            disabled={isReadOnly}
            placeholder="e.g., documents, photos, people, countries, sensor readings…"
            className={`${inputClass} resize-y`}
            rows={2}
          />
        </FormField>

        <FormField
          label="How the data were collected / generated (Optional)"
          badge={
            (aiSuggestedFields?.collectionMethod?.suggested || aiSuggestedFields?.data_collection?.suggested) && (
              <AiSuggestedBadge
                evidence={aiSuggestedFields?.collectionMethod?.evidence || aiSuggestedFields?.data_collection?.evidence}
              />
            )
          }
        >
          <textarea
            value={collectionMethod}
            onChange={(e) => setCollectionMethod(e.target.value)}
            disabled={isReadOnly}
            placeholder="1–3 sentences describing the collection or generation method…"
            className={`${inputClass} resize-y`}
            rows={3}
          />
        </FormField>

        <FormField label="Recommended Data Splits (Optional)">
          <textarea
            value={recommendedSplits}
            onChange={(e) => setRecommendedSplits(e.target.value)}
            disabled={isReadOnly}
            placeholder="e.g., training (70%), validation (15%), testing (15%)…"
            className={`${inputClass} resize-y`}
            rows={2}
          />
        </FormField>

        {sensitiveColsHint && sensitiveColsHint.length > 0 && (
          <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200/90 rounded-lg flex items-start gap-2.5 text-xs text-amber-900 animate-fade-in-up">
            <span className="text-amber-600 text-sm shrink-0">⚠️</span>
            <div>
              <span className="font-semibold">Sensitive data check: </span>
              <span>
                Column(s) <strong className="font-mono">{sensitiveColsHint.join(", ")}</strong> may contain personal or identifying data. Please review your dataset and disclose any sensitive data below.
              </span>
            </div>
          </div>
        )}

        <FormField label="Sensitive Data Disclosure (Optional)">
          <textarea
            value={sensitiveData}
            onChange={(e) => setSensitiveData(e.target.value)}
            disabled={isReadOnly}
            placeholder="e.g., racial or ethnic origin, sexual orientation, religious beliefs, political opinions, or union memberships…"
            className={`${inputClass} resize-y`}
            rows={3}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-6">
          <FormField
            label="Data Preprocessing Performed (Optional)"
            badge={
              (aiSuggestedFields?.preprocessingSteps?.suggested || aiSuggestedFields?.preprocessing?.suggested) && (
                <AiSuggestedBadge
                  evidence={aiSuggestedFields?.preprocessingSteps?.evidence || aiSuggestedFields?.preprocessing?.evidence}
                />
              )
            }
          >
            <textarea
              value={preprocessingSteps}
              onChange={(e) => setPreprocessingSteps(e.target.value)}
              disabled={isReadOnly}
              placeholder="e.g., tokenization, discretization, removal of instances, processing of missing values…"
              className={`${inputClass} resize-y`}
              rows={3}
            />
          </FormField>
          <FormField label="Additional Information / Citation Notes (Optional)">
            <textarea
              value={citationNotes}
              onChange={(e) => setCitationNotes(e.target.value)}
              disabled={isReadOnly}
              placeholder="Any further context, plus preferred citation format if the dataset is made public…"
              className={`${inputClass} resize-y`}
              rows={3}
            />
          </FormField>
        </div>

        <div className="mt-4 rounded-lg bg-[#EAF0FB] px-5 py-3 text-sm text-[#2C5AAE]">
          ⓘ A persistent identifier (DOI or equivalent) will be assigned automatically when the dataset is published.
        </div>
      </section>

      {localError && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-700 mt-4">
          <span className="shrink-0 text-base">⚠</span>
          <span>{localError}</span>
        </div>
      )}
      {submitError && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700 mt-4">
          <span className="shrink-0 text-base">⚠️</span>
          <span>{submitError}</span>
        </div>
      )}

      <div className="flex justify-between items-center mt-10 pt-6 border-t border-[#E3E1DA]">
        <button type="button" className="text-gray-500 text-base font-semibold" onClick={onBack}>← Back</button>
        <button type="submit" disabled={isSubmitting || isReadOnly} className="bg-[#A67A0D] hover:bg-[#8f690b] text-white rounded-md px-7 py-3.5 text-base font-semibold disabled:opacity-60">{isSubmitting ? "Saving…" : "Continue →"}</button>
      </div>
    </form>
  );
}
