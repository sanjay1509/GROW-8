
import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Save,
  Send,
  ClipboardCheck,
  X,
} from "lucide-react";
import { getSkills } from "../../services/profile";
import type { Skill } from "../../services/profile";
import "./CreatorOpportunity.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

type Category = {
  code: string;
  name: string;
  description: string;
};

type OpportunityForm = {
  title: string;
  category_id: string;
  description: string;
  requirements: string;
  location: string;
  work_mode: string;
  start_date: string;
  end_date: string;
  application_deadline: string;
  expected_hours: string;
  applicant_limit: string;
  compensation_type: string;
  compensation_amount: string;
  compensation_currency: string;
  working_conditions: string;
  safety_information: string;
  accessibility_details: string;
};

type CreatedOpportunity = {
  opportunity_id?: number;
  status?: string;
};

const initialForm: OpportunityForm = {
  title: "",
  category_id: "",
  description: "",
  requirements: "",
  location: "",
  work_mode: "remote",
  start_date: "",
  end_date: "",
  application_deadline: "",
  expected_hours: "",
  applicant_limit: "",
  compensation_type: "unpaid",
  compensation_amount: "",
  compensation_currency: "CAD",
  working_conditions: "",
  safety_information: "",
  accessibility_details: "",
};

function getErrorMessage(data: unknown): string {
  if (!data || typeof data !== "object") {
    return "The server could not complete your request.";
  }

  const obj = data as {
    detail?: unknown;
    message?: unknown;
    error?: { message?: unknown; details?: unknown };
  };

  if (typeof obj.detail === "string") {
    return obj.detail;
  }

  if (typeof obj.message === "string") {
    return obj.message;
  }

  if (typeof obj.error?.message === "string") {
    const details = obj.error.details;

    if (Array.isArray(details)) {
      const messages = details
        .map((item) => {
          if (item && typeof item === "object" && "message" in item) {
            return String(item.message);
          }
          return "";
        })
        .filter(Boolean);

      return messages.length
        ? `${obj.error.message}: ${messages.join("; ")}`
        : obj.error.message;
    }

    return obj.error.message;
  }

  if (Array.isArray(obj.detail)) {
    return obj.detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String(item.msg)
          : String(item)
      )
      .join("; ");
  }

  return "The server rejected the request. Check the API response.";
}

function formatDate(value: string): string {
  if (!value) return "Not specified";

  const date = new Date(`${value}T12:00:00`);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
}

export default function CreateOpportunity() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editingDraftId = Number(searchParams.get("draft_id")) || null;

  const [form, setForm] = useState<OpportunityForm>(initialForm);
  const [categories, setCategories] = useState<Category[]>([]);
  // Skills the opportunity needs: contributors who list one are notified when it's
  // published, and approved work verifies them (ADR 0019).
  const [skillOptions, setSkillOptions] = useState<Skill[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [error, setError] = useState("");
  // POST /opportunities answers 409 ORGANIZATION_REQUIRED until the creator sets one up.
  const [organizationRequired, setOrganizationRequired] = useState(false);
  const [success, setSuccess] = useState("");
  // Set once the draft exists, so a retry after a failed publish reuses it.
  const [draftId, setDraftId] = useState<number | null>(null);

  useEffect(() => {
    if (!editingDraftId) return;
    const token = localStorage.getItem("access_token");
    if (!token) {
      setError("Please sign in as a creator before editing this draft.");
      return;
    }
    let active = true;
    setDraftId(editingDraftId);
    setLoadingCategories(true);
    fetch(`${API_BASE_URL}/opportunities/${editingDraftId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const data: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(getErrorMessage(data));
        return data as {
          status?: string;
          title?: string;
          category?: string | { code?: string };
          description?: string;
          requirements?: string | null;
          location?: string | null;
          work_mode?: string;
          start_date?: string | null;
          end_date?: string | null;
          application_deadline?: string | null;
          expected_hours?: number | null;
          applicant_limit?: number | null;
          compensation_type?: string;
          compensation_amount?: number | null;
          compensation_currency?: string;
          working_conditions?: string | null;
          safety_information?: string | null;
          accessibility_details?: string | null;
          skills?: Array<string | { code: string }>;
        };
      })
      .then((item) => {
        if (!active) return;
        if (String(item.status || "").toLowerCase() !== "draft") {
          throw new Error("Only draft opportunities can be edited here.");
        }
        setForm({
          title: item.title || "",
          category_id: typeof item.category === "string" ? item.category : item.category?.code || "",
          description: item.description || "",
          requirements: item.requirements || "",
          location: item.location || "",
          work_mode: item.work_mode || "remote",
          start_date: item.start_date?.slice(0, 10) || "",
          end_date: item.end_date?.slice(0, 10) || "",
          application_deadline: item.application_deadline?.slice(0, 10) || "",
          expected_hours: item.expected_hours == null ? "" : String(item.expected_hours),
          applicant_limit: item.applicant_limit == null ? "" : String(item.applicant_limit),
          compensation_type: item.compensation_type || "unpaid",
          compensation_amount: item.compensation_amount == null ? "" : String(item.compensation_amount),
          compensation_currency: item.compensation_currency || "CAD",
          working_conditions: item.working_conditions || "",
          safety_information: item.safety_information || "",
          accessibility_details: item.accessibility_details || "",
        });
        setSelectedSkills(Array.isArray(item.skills) ? item.skills.map((skill) => typeof skill === "string" ? skill : skill.code) : []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load this draft.");
      })
      .finally(() => {
        if (active) setLoadingCategories(false);
      });
    return () => { active = false; };
  }, [editingDraftId]);

  useEffect(() => {
    let active = true;
    getSkills()
      .then((skills) => {
        if (active) setSkillOptions(skills);
      })
      .catch(() => {
        // The form still works without skills; the picker just stays empty.
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleSkill(code: string) {
    setSelectedSkills((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : current.length >= 20
          ? current
          : [...current, code]
    );
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadCategories() {
      try {
        const response = await fetch(`${API_BASE_URL}/categories`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load categories from the backend.");
        }

        const result: unknown = await response.json();

        const rows = Array.isArray(result)
          ? result
          : result &&
              typeof result === "object" &&
              "items" in result &&
              Array.isArray(result.items)
            ? result.items
            : result &&
                typeof result === "object" &&
                "categories" in result &&
                Array.isArray(result.categories)
              ? result.categories
              : [];

        setCategories(
          rows.filter(
            (item): item is Category =>
              !!item &&
              typeof item === "object" &&
              "code" in item &&
              typeof item.code === "string" &&
              "name" in item &&
              typeof item.name === "string"
          )
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Could not load opportunity categories."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingCategories(false);
        }
      }
    }

    void loadCategories();

    return () => controller.abort();
  }, []);

  function handleChange(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    const { name, value } = event.target;

    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
    setSuccess("");
  }

  function validateForm(focusMissingField = true): boolean {
    const missing: Array<{ id: string; label: string }> = [];
    if (!form.title.trim()) missing.push({ id: "title", label: "Opportunity title" });
    if (!form.category_id) missing.push({ id: "category_id", label: "Category" });
    if (!form.description.trim()) missing.push({ id: "description", label: "Description" });
    if (form.compensation_type === "paid" && !form.compensation_amount.trim()) {
      missing.push({ id: "compensation_amount", label: "Compensation amount" });
    }

    if (missing.length) {
      const names = missing.map((field) => field.label).join(", ");
      setError(`Complete the required field${missing.length > 1 ? "s" : ""}: ${names}.`);
      if (focusMissingField) {
        const firstMissing = document.getElementById(missing[0].id);
        firstMissing?.focus({ preventScroll: true });
        firstMissing?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return false;
    }

    if (
      form.start_date &&
      form.end_date &&
      form.end_date < form.start_date
    ) {
      setError("The end date cannot be earlier than the start date.");
      return false;
    }

    if (
      form.application_deadline &&
      form.start_date &&
      form.application_deadline > form.start_date
    ) {
      setError("The application deadline should not be after the start date.");
      return false;
    }

    if (
      form.compensation_type === "paid" &&
      (!form.compensation_amount.trim() ||
        !Number.isFinite(Number(form.compensation_amount)) ||
        Number(form.compensation_amount) < 0)
    ) {
      setError("Enter a valid compensation amount.");
      return false;
    }

    if (
      form.expected_hours &&
      (!Number.isFinite(Number(form.expected_hours)) ||
        Number(form.expected_hours) < 1)
    ) {
      setError("Expected hours must be at least 1.");
      return false;
    }

    if (
      form.applicant_limit &&
      (!Number.isFinite(Number(form.applicant_limit)) ||
        Number(form.applicant_limit) < 1)
    ) {
      setError("The applicant limit must be at least 1.");
      return false;
    }

    return true;
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
    saveAsDraft: boolean,
    confirmPublish = false
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!validateForm(!confirmPublish)) {
      if (!confirmPublish) setShowReview(false);
      return;
    }

    // Publishing first requires the creator to review the details.
    if (!saveAsDraft && !confirmPublish) {
      setShowReview(true);
      return;
    }

    const token = localStorage.getItem("access_token");

    if (!token) {
      setShowReview(false);
      setError("Please sign in as a creator before continuing.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        title: form.title.trim(),
        category: form.category_id,
        description: form.description.trim(),
        requirements: form.requirements.trim() || null,
        skills: selectedSkills,
        location: form.location.trim() || null,
        work_mode: form.work_mode,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        application_deadline: form.application_deadline
          ? `${form.application_deadline}T23:59:59Z`
          : null,
        expected_hours: form.expected_hours
          ? Number(form.expected_hours)
          : null,
        applicant_limit: form.applicant_limit
          ? Number(form.applicant_limit)
          : null,
        compensation_type:
          form.compensation_type === "paid" ? "paid" : "unpaid",
        compensation_amount:
          form.compensation_type === "paid"
            ? Number(form.compensation_amount)
            : null,
        working_conditions: form.working_conditions.trim() || null,
        safety_information: form.safety_information.trim() || null,
        accessibility_details:
          form.accessibility_details.trim() || null,
      };

      // Create the draft the first time; on a retry (e.g. publishing failed),
      // update the draft already created instead of creating a duplicate.
      const response = await fetch(
        draftId
          ? `${API_BASE_URL}/opportunities/${draftId}`
          : `${API_BASE_URL}/opportunities`,
        {
          method: draftId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const code = (data as { error?: { code?: string } } | null)?.error?.code;
        setOrganizationRequired(code === "ORGANIZATION_REQUIRED");
        throw new Error(
          code === "ORGANIZATION_REQUIRED"
            ? "Set up your organization before creating opportunities."
            : getErrorMessage(data)
        );
      }

      setOrganizationRequired(false);
      const created = data as CreatedOpportunity;

      if (created.opportunity_id) {
        setDraftId(created.opportunity_id);
      }

      // Save Draft ends here. Do not publish it.
      if (saveAsDraft) {
        setShowReview(false);
        setSuccess("Your opportunity draft was saved.");

        window.setTimeout(() => {
          navigate("/creator/opportunities");
        }, 900);

        return;
      }

      if (!created.opportunity_id) {
        throw new Error(
          "The opportunity was created, but its ID was not returned."
        );
      }

      // Publish only after the creator confirms the review.
      const publishResponse = await fetch(
        `${API_BASE_URL}/opportunities/${created.opportunity_id}/publish`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const publishData: unknown = await publishResponse
        .json()
        .catch(() => null);

      if (!publishResponse.ok) {
        throw new Error(
          `The opportunity was created as a draft, but publishing failed (HTTP ${publishResponse.status}): ${getErrorMessage(publishData)}`
        );
      }

      setShowReview(false);
      setSuccess("Your opportunity was published successfully.");

      window.setTimeout(() => {
        navigate("/creator/opportunities");
      }, 900);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating the opportunity."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const selectedCategory = categories.find(
    (category) => category.code === form.category_id
  );

  return (
    <main className="create-opportunity-page">
      <div className="create-opportunity-container">
        <Link to="/creator/dashboard" className="co-back-link">
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        <header className="co-header">
          <div>
            <span className="co-eyebrow">CREATOR WORKSPACE</span>
            <h1>{editingDraftId ? "Edit Opportunity Draft" : "Create an Opportunity"}</h1>
            <p>
              Share meaningful work and help contributors learn, contribute,
              and grow.
            </p>
          </div>

          <span className="co-header-icon">
            <BriefcaseBusiness size={29} />
          </span>
        </header>

        {error && (
          <div className="co-alert co-alert-error" role="alert">
            <strong>Unable to continue</strong>
            <p>{error}</p>
            {organizationRequired && (
              <p>
                <Link to="/creator/profile#organization">Set up your organization</Link>
              </p>
            )}
          </div>
        )}

        {success && (
          <div className="co-alert co-alert-success" role="status">
            {success}
          </div>
        )}

        <form
          className="co-form"
          noValidate
          onSubmit={(event) => void handleSubmit(event, false)}
        >
          <section className="co-card">
            <div className="co-section-heading">
              <span className="co-section-number">01</span>
              <div>
                <h2>Basic information</h2>
                <p>Describe the opportunity and what it offers.</p>
              </div>
            </div>

            <div className="co-field">
              <label htmlFor="title">Opportunity title *</label>
              <input
                id="title"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Frontend Developer Volunteer"
                maxLength={200}
                required
              />
            </div>

            <div className="co-form-grid">
              <div className="co-field">
                <label htmlFor="category_id">Category *</label>
                <select
                  id="category_id"
                  name="category_id"
                  value={form.category_id}
                  onChange={handleChange}
                  disabled={loadingCategories}
                  required
                >
                  <option value="">
                    {loadingCategories
                      ? "Loading categories..."
                      : "Choose a category"}
                  </option>

                  {categories.map((category) => (
                    <option key={category.code} value={category.code}>
                      {category.name}
                    </option>
                  ))}
                </select>

                {!loadingCategories && categories.length === 0 && (
                  <small>
                    No categories found. Check GET /api/v1/categories.
                  </small>
                )}
              </div>

              <div className="co-field">
                <label htmlFor="location">Location</label>
                <input
                  id="location"
                  name="location"
                  value={form.location}
                  onChange={handleChange}
                  placeholder="e.g. Calgary, Alberta"
                />
              </div>
            </div>

            <div className="co-field">
              <label htmlFor="description">Description *</label>
              <textarea
                id="description"
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Explain the purpose, responsibilities, and expected outcomes..."
                rows={6}
                required
              />
            </div>

            <div className="co-field">
              <label htmlFor="requirements">Requirements and skills</label>
              <textarea
                id="requirements"
                name="requirements"
                value={form.requirements}
                onChange={handleChange}
                placeholder="List useful skills, experience, or qualifications..."
                rows={4}
              />
            </div>

            <div className="co-field">
              <span className="co-skills-label" id="co-skills-label">
                Skills needed
              </span>
              <p className="co-skills-hint">
                Contributors who list one of these skills are notified when you publish, and
                approved work verifies the skill for them. Up to 20.
              </p>
              <div className="co-skill-chips" role="group" aria-labelledby="co-skills-label">
                {skillOptions.map((skill) => {
                  const selected = selectedSkills.includes(skill.code);
                  return (
                    <button
                      key={skill.code}
                      type="button"
                      className={`co-skill-chip${selected ? " is-selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => toggleSkill(skill.code)}
                    >
                      {skill.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="co-card">
            <div className="co-section-heading">
              <span className="co-section-number">02</span>
              <div>
                <h2>Work arrangement</h2>
                <p>Set expectations for location, timing, and workload.</p>
              </div>
            </div>

            <div className="co-field">
              <label htmlFor="work_mode">Work mode *</label>
              <select
                id="work_mode"
                name="work_mode"
                value={form.work_mode}
                onChange={handleChange}
                required
              >
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="on_site">On-site</option>
              </select>
            </div>

            <div className="co-form-grid">
              <div className="co-field">
                <label htmlFor="start_date">Start date</label>
                <input
                  id="start_date"
                  name="start_date"
                  type="date"
                  value={form.start_date}
                  onChange={handleChange}
                />
              </div>

              <div className="co-field">
                <label htmlFor="end_date">End date</label>
                <input
                  id="end_date"
                  name="end_date"
                  type="date"
                  min={form.start_date || undefined}
                  value={form.end_date}
                  onChange={handleChange}
                />
              </div>

              <div className="co-field">
                <label htmlFor="application_deadline">
                  Application deadline
                </label>
                <input
                  id="application_deadline"
                  name="application_deadline"
                  type="date"
                  value={form.application_deadline}
                  onChange={handleChange}
                />
              </div>

              <div className="co-field">
                <label htmlFor="expected_hours">Expected hours</label>
                <input
                  id="expected_hours"
                  name="expected_hours"
                  type="number"
                  min="1"
                  step="1"
                  value={form.expected_hours}
                  onChange={handleChange}
                  placeholder="e.g. 40"
                />
              </div>
            </div>

            <div className="co-field">
              <label htmlFor="applicant_limit">Applicant limit</label>
              <input
                id="applicant_limit"
                name="applicant_limit"
                type="number"
                min="1"
                step="1"
                value={form.applicant_limit}
                onChange={handleChange}
                placeholder="Leave blank for no limit"
              />
            </div>
          </section>

          <section className="co-card">
            <div className="co-section-heading">
              <span className="co-section-number">03</span>
              <div>
                <h2>Compensation</h2>
                <p>Explain whether the opportunity is paid or voluntary.</p>
              </div>
            </div>

            <div className="co-field">
              <label htmlFor="compensation_type">Compensation type *</label>
              <select
                id="compensation_type"
                name="compensation_type"
                value={form.compensation_type}
                onChange={handleChange}
              >
                <option value="unpaid">Unpaid / Volunteer</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            {form.compensation_type === "paid" && (
              <div className="co-form-grid">
                <div className="co-field">
                  <label htmlFor="compensation_amount">Amount *</label>
                  <input
                    id="compensation_amount"
                    name="compensation_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.compensation_amount}
                    onChange={handleChange}
                    required
                    placeholder="e.g. 25"
                  />
                </div>

                <div className="co-field">
                  <label htmlFor="compensation_currency">Currency</label>
                  <select
                    id="compensation_currency"
                    name="compensation_currency"
                    value={form.compensation_currency}
                    onChange={handleChange}
                  >
                    <option value="CAD">CAD — Canadian Dollar</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          <section className="co-card">
            <div className="co-section-heading">
              <span className="co-section-number">04</span>
              <div>
                <h2>Safety and accessibility</h2>
                <p>Help contributors understand the work environment.</p>
              </div>
            </div>

            <div className="co-field">
              <label htmlFor="working_conditions">Working conditions</label>
              <textarea
                id="working_conditions"
                name="working_conditions"
                value={form.working_conditions}
                onChange={handleChange}
                rows={3}
                placeholder="Describe hours, supervision, equipment, and expectations..."
              />
            </div>

            <div className="co-field">
              <label htmlFor="safety_information">Safety information</label>
              <textarea
                id="safety_information"
                name="safety_information"
                value={form.safety_information}
                onChange={handleChange}
                rows={3}
                placeholder="Include relevant safety guidance and precautions..."
              />
            </div>

            <div className="co-field">
              <label htmlFor="accessibility_details">
                Accessibility arrangements
              </label>
              <textarea
                id="accessibility_details"
                name="accessibility_details"
                value={form.accessibility_details}
                onChange={handleChange}
                rows={3}
                placeholder="Describe accessibility features or accommodations..."
              />
            </div>
          </section>

          <div className="co-actions">
            <Link
              to="/creator/dashboard"
              className="co-button co-button-light"
            >
              Cancel
            </Link>

            <button
              type="button"
              className="co-button co-button-outline"
              disabled={submitting}
              onClick={(event) => {
                const formElement = event.currentTarget.form;

                if (formElement && formElement.reportValidity()) {
                  void handleSubmit(
                    {
                      preventDefault: () => {},
                    } as FormEvent<HTMLFormElement>,
                    true
                  );
                }
              }}
            >
              <Save size={17} />
              Save Draft
            </button>

            <button
              type="submit"
              className="co-button co-button-primary"
              disabled={submitting || loadingCategories}
            >
              <Send size={17} />
              {submitting ? "Submitting..." : "Review & Publish"}
            </button>
          </div>

          <p className="co-required-note">
            Fields marked * are required. Review your details before
            publishing your opportunity.
          </p>
        </form>
      </div>

      {/* Opportunity review popup */}
      {showReview && (
        <div
          className="co-review-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !submitting
            ) {
              setShowReview(false);
            }
          }}
        >
          <section
            className="co-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="co-review-title"
          >
            <div className="co-review-header">
              <span className="co-review-icon">
                <ClipboardCheck size={25} />
              </span>

              <div className="co-review-heading-text">
                <span className="co-eyebrow">FINAL REVIEW</span>
                <h2 id="co-review-title">Review Your Opportunity</h2>
                <p>
                  Check your information before publishing it on GROW8.
                </p>
              </div>

              <button
                type="button"
                className="co-review-close"
                aria-label="Close review"
                disabled={submitting}
                onClick={() => setShowReview(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="co-review-content">
              <section className="co-review-section">
                <h3>Basic Information</h3>

                <div className="co-review-row">
                  <span>Title</span>
                  <strong>{form.title || "Not provided"}</strong>
                </div>

                <div className="co-review-row">
                  <span>Category</span>
                  <strong>
                    {selectedCategory?.name ||
                      form.category_id ||
                      "Not provided"}
                  </strong>
                </div>

                <div className="co-review-field">
                  <span>Description</span>
                  <p>{form.description || "Not provided"}</p>
                </div>

                <div className="co-review-field">
                  <span>Requirements and Skills</span>
                  <p>{form.requirements || "Not provided"}</p>
                </div>
                <div className="co-review-field">
                  <span>Skills needed</span>
                  <p>
                    {selectedSkills.length
                      ? skillOptions
                          .filter((skill) => selectedSkills.includes(skill.code))
                          .map((skill) => skill.name)
                          .join(", ")
                      : "None selected: no contributors will be notified by skill"}
                  </p>
                </div>
              </section>

              <section className="co-review-section">
                <h3>Work Arrangement</h3>

                <div className="co-review-row">
                  <span>Work Mode</span>
                  <strong>
                    {form.work_mode.charAt(0).toUpperCase() +
                      form.work_mode.slice(1)}
                  </strong>
                </div>

                <div className="co-review-row">
                  <span>Location</span>
                  <strong>{form.location || "Not provided"}</strong>
                </div>

                <div className="co-review-row">
                  <span>Start Date</span>
                  <strong>{formatDate(form.start_date)}</strong>
                </div>

                <div className="co-review-row">
                  <span>End Date</span>
                  <strong>{formatDate(form.end_date)}</strong>
                </div>

                <div className="co-review-row">
                  <span>Application Deadline</span>
                  <strong>
                    {formatDate(form.application_deadline)}
                  </strong>
                </div>

                <div className="co-review-row">
                  <span>Expected Hours</span>
                  <strong>
                    {form.expected_hours
                      ? `${form.expected_hours} hours`
                      : "Not specified"}
                  </strong>
                </div>

                <div className="co-review-row">
                  <span>Applicant Limit</span>
                  <strong>{form.applicant_limit || "No limit"}</strong>
                </div>
              </section>

              <section className="co-review-section">
                <h3>Compensation</h3>

                <div className="co-review-row">
                  <span>Type</span>
                  <strong>
                    {form.compensation_type === "paid"
                      ? "Paid"
                      : "Unpaid / Volunteer"}
                  </strong>
                </div>

                {form.compensation_type === "paid" && (
                  <>
                    <div className="co-review-row">
                      <span>Amount</span>
                      <strong>
                        {form.compensation_amount
                          ? `${form.compensation_currency} ${Number(
                              form.compensation_amount
                            ).toFixed(2)}`
                          : "Not provided"}
                      </strong>
                    </div>

                    <div className="co-review-row">
                      <span>Currency</span>
                      <strong>{form.compensation_currency}</strong>
                    </div>
                  </>
                )}
              </section>

              <section className="co-review-section">
                <h3>Safety and Accessibility</h3>

                <div className="co-review-field">
                  <span>Working Conditions</span>
                  <p>{form.working_conditions || "Not provided"}</p>
                </div>

                <div className="co-review-field">
                  <span>Safety Information</span>
                  <p>{form.safety_information || "Not provided"}</p>
                </div>

                <div className="co-review-field">
                  <span>Accessibility Arrangements</span>
                  <p>{form.accessibility_details || "Not provided"}</p>
                </div>
              </section>
            </div>

            <div className="co-review-notice">
              <strong>Ready to publish?</strong>
              <p>
                Confirming will create your opportunity and send it for
                publication. Make sure all details are correct.
              </p>
            </div>

            {error && (
              <div className="co-review-error" role="alert">
                <strong>Unable to publish</strong>
                <p>{error}</p>
              </div>
            )}

            <div className="co-review-actions">
              <button
                type="button"
                className="co-button co-button-light"
                disabled={submitting}
                onClick={() => setShowReview(false)}
              >
                <ArrowLeft size={17} />
                Back to Edit
              </button>

              <button
                type="button"
                className="co-button co-button-primary"
                disabled={submitting}
                onClick={() => {
                  void handleSubmit(
                    {
                      preventDefault: () => {},
                    } as FormEvent<HTMLFormElement>,
                    false,
                    true
                  );
                }}
              >
                <Send size={17} />
                {submitting ? "Publishing..." : "Confirm & Publish"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
