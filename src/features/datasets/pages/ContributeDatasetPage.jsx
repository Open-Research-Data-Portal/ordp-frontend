import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import ContributeLayout from "../../../layouts/ContributeLayout";
import DetailsForm from "../components/DetailsForm";
import MetadataForm from "../../metadata/components/MetadataForm";
import UploadForm from "../components/UploadForm";
import PolicyForm from "../components/PolicyForm";
import PreReviewSummary from "../components/PreReviewSummary";
import AiAnalysisProgress from "../components/AiAnalysisProgress";
import { useAuth } from "../../../context/useAuth";
import { getDashboardPath, isProfileComplete } from "../../../utils/userRoles";
import useDatasetSubmission from "../hooks/useDatasetSubmission";

const STEPS = ["Upload", "Details", "Metadata", "Policy", "Review"];

export default function ContributeDatasetPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, loading } = useAuth();
  const {
    step,
    formData,
    aiSuggestedFields,
    isAnalyzing,
    analysisStageMessage,
    isSubmitted,
    goToStep,
    goToPreviousStep,
    submitDetails,
    inviteCoauthor,
    submitMetadata,
    submitUpload,
    submitPolicy,
    submitFinal,
    resumeDraftUpload,
    isSubmitting,
    submitError,
    uploadStage,
  } = useDatasetSubmission(searchParams.get("new") ? "__new__" : searchParams.get("draft"));

  useEffect(() => {
    const draftId = searchParams.get("draft");
    if (draftId && draftId !== "__new__") {
      resumeDraftUpload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  if (loading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Backstop behind the route guard (ProfileCompleteRoute in AppRoutes.jsx).
  // Covers the case where this page is reached some other way, or the
  // user's profile state changes mid-session in another tab.
  if (!isProfileComplete(user)) {
    return <Navigate to="/researcher-dashboard?incomplete=1" replace />;
  }

  const handleFinalSubmit = async (policyData) => {
    const result = await submitFinal(policyData);
    if (result) navigate("/datasets/contribute/success", { state: { submission: result } });
  };

  const primaryUploadedFile = formData.upload?.files?.[0];
  const uploadedFilename = primaryUploadedFile?.name || primaryUploadedFile?.file?.name || "your file";

  return (
    <ContributeLayout
      currentStep={step}
      steps={STEPS}
      onStepClick={isSubmitted ? undefined : goToStep}
    >
      <button
        type="button"
        onClick={() => navigate(getDashboardPath(user))}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy transition"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>

      {isAnalyzing ? (
        <AiAnalysisProgress
          filename={uploadedFilename}
          stageMessage={analysisStageMessage}
        />
      ) : (
        <div key={step} className="animate-[fadeSlideIn_0.35s_ease-out]">
          {step === 1 && (
            <UploadForm
              initialValues={formData.upload}
              onNext={submitUpload}
              isSubmitting={isSubmitting}
              submitError={submitError}
              uploadStage={uploadStage}
            />
          )}
          {step === 2 && (
            <DetailsForm
              initialValues={formData.details}
              onNext={submitDetails}
              onBack={goToPreviousStep}
              onInvite={inviteCoauthor}
              isSubmitting={isSubmitting}
              submitError={submitError}
              aiSuggestedFields={aiSuggestedFields}
              isReadOnly={isSubmitted}
            />
          )}
          {step === 3 && (
            <MetadataForm
              initialValues={formData.metadata}
              onNext={submitMetadata}
              onBack={goToPreviousStep}
              isSubmitting={isSubmitting}
              submitError={submitError}
              aiSuggestedFields={aiSuggestedFields}
              isReadOnly={isSubmitted}
            />
          )}
          {step === 4 && (
            <PolicyForm
              initialValues={formData.policy}
              onSubmit={submitPolicy}
              onBack={goToPreviousStep}
              isSubmitting={isSubmitting}
              submitError={submitError}
              isReadOnly={isSubmitted}
            />
          )}
          {step === 5 && (
            <PreReviewSummary
              formData={formData}
              onEditStep={isSubmitted ? undefined : goToStep}
              onSubmitForReview={() =>
                handleFinalSubmit({ ...formData.policy, isDraft: false, termsAccepted: true })
              }
              onSaveDraft={() =>
                handleFinalSubmit({ ...formData.policy, isDraft: true, termsAccepted: true })
              }
              isSubmitting={isSubmitting}
              submitError={submitError}
              aiSuggestedFields={aiSuggestedFields}
              isReadOnly={isSubmitted}
            />
          )}
        </div>
      )}
    </ContributeLayout>
  );
}
