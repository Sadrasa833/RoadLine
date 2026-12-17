export type ServiceCategory =
  | "roadside_assistance"
  | "towing"
  | "transportation"
  | "legacy";

export type CompanySettings = {
  company_name: string;
  legal_name: string;
  tagline: string;
  description: string;
  hero_eyebrow: string;
  hero_title: string;
  hero_highlight: string;
  hero_subtitle: string;
  hero_image_url: string;
  primary_phone: string;
  emergency_phone: string;
  email: string;
  street_address: string;
  city: string;
  region: string;
  postal_code: string;
  full_address: string;
  service_region: string;
  hours: Record<string, string>;
  social_links: Record<string, string>;
  demo_notice: string;
  is_configured: boolean;
};

export type ServiceSummary = {
  id: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  summary: string;
  icon: string;
  hero_image: string | null;
  featured: boolean;
};

export type RelatedService = Pick<
  ServiceSummary,
  "id" | "title" | "slug" | "summary" | "icon" | "hero_image"
>;

export type ProcessStep = {
  title: string;
  description: string;
};

export type ServiceDetail = Omit<ServiceSummary, "featured"> & {
  description: string;
  benefits: string[];
  process_steps: ProcessStep[];
  price_note: string;
  related_services: RelatedService[];
  faqs: { id: string; question: string; answer: string }[];
  seo_title: string;
  seo_description: string;
};

export type Vehicle = {
  id: string;
  name: string;
  unit_number: string;
  category: string;
  category_slug: string;
  description: string;
  image: string | null;
  capacity_kg: number | null;
  deck_length_m: string | null;
  specs: { label: string; value: string }[];
  availability: string;
  is_featured: boolean;
  is_demo?: boolean;
};

export type ServiceArea = {
  id: string;
  city: string;
  region: string;
  country: string;
  slug: string;
  description: string;
  coverage_note: string;
  latitude: string | null;
  longitude: string | null;
  featured: boolean;
  is_sample: boolean;
};

export type Faq = {
  id: string;
  question: string;
  answer: string;
  category: string;
  service_slug: string | null;
  sort_order: number;
};

export type Testimonial = {
  id: string;
  author_name: string;
  company: string;
  city: string;
  quote: string;
  rating: number;
  source_url: string;
  is_sample: boolean;
  service_name: string | null;
};

export type WebsitePage = {
  slug: string;
  title: string;
  subtitle: string;
  body: string;
  template: string;
  seo_title: string;
  seo_description: string;
  last_reviewed_at: string | null;
  updated_at: string;
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type RequestReceipt = {
  reference: string;
  status: string;
  status_display: string;
  service: string;
  vehicle_type: string;
  pickup_city: string;
  destination_city: string;
  request_type: string;
  scheduled_date: string | null;
  scheduled_time_window: string;
  created_at: string;
};

export type TrackingRecord = {
  reference: string;
  status: string;
  status_display: string;
  service: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  vehicle_type: string;
  pickup_city: string;
  destination_city: string;
  request_type: string;
  scheduled_date: string | null;
  scheduled_time_window: string;
  assigned_driver: { name: string } | null;
  created_at: string;
  updated_at: string;
};

export type StaffUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "executive" | "dispatcher" | "editor";
};

export type AdminDriverSummary = {
  id: string;
  full_name: string;
  phone: string;
  availability: string;
  employment_status: string;
};

export type AdminRequest = {
  id: string;
  reference: string;
  status: string;
  status_display?: string;
  priority: string;
  priority_display?: string;
  service: string;
  service_slug?: string;
  service_category?: ServiceCategory;
  service_category_label?: string;
  service_is_legacy?: boolean;
  request_type: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  pickup_address?: string;
  pickup_city: string;
  pickup_postal_code?: string;
  destination_address?: string;
  destination_city: string;
  scheduled_date: string | null;
  scheduled_time_window?: string;
  assigned_driver: string | null;
  assigned_driver_detail?: AdminDriverSummary | null;
  assigned_vehicle: string | null;
  assigned_vehicle_detail?: Vehicle | null;
  created_at: string;
  updated_at: string;
  vehicle_type?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  vehicle_year?: number | null;
  vehicle_condition?: string;
  vehicle_details?: string;
  service_details?: Record<string, string>;
  destination_unknown?: boolean;
  destination_postal_code?: string;
  customer_notes?: string;
  internal_notes?: string;
  estimated_price?: string | null;
  final_price?: string | null;
  currency?: string;
  cancellation_reason?: string;
  completed_at?: string | null;
  cancelled_at?: string | null;
  source?: string;
  timeline?: TimelineEntry[];
  quotes?: AdminQuote[];
  invoices?: Invoice[];
  available_transitions?: { value: string; label: string }[];
};

export type Invoice = {
  id: string;
  number: string;
  subtotal: string;
  tax: string;
  total: string;
  currency: string;
  status: string;
  issued_on: string | null;
  due_on: string | null;
  paid_on: string | null;
  created_at: string;
};

export type TimelineEntry = {
  id: string;
  from_status: string;
  to_status: string;
  note: string;
  changed_by_name: string;
  created_at: string;
};

export type AdminQuote = {
  id: string;
  version: number;
  amount: string;
  currency: string;
  status: string;
  notes: string;
  line_items?: { description?: string; amount?: string }[];
  valid_until?: string | null;
  created_by_name?: string;
  created_at: string;
};

export type AdminDriver = {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  licence_number: string;
  licence_class: string;
  licence_expiry?: string | null;
  employment_status: string;
  availability: string;
  default_vehicle: string | null;
  default_vehicle_name: string | null;
  notes: string;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
};

export type AdminVehicle = Vehicle & {
  category_name?: string;
  image_url?: string;
  plate_number?: string;
  maintenance_status?: string;
  sort_order?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AdminVehicleCategory = {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
};

export type DashboardData = {
  generated_at: string;
  totals: {
    all: number;
    new: number;
    pending: number;
    confirmed: number;
    active: number;
    completed: number;
    cancelled: number;
  };
  status_counts: Record<string, number>;
  today: { scheduled: number; new: number };
  unread_notifications: number;
  recent_requests: AdminRequest[];
  recent_notifications: {
    id: string;
    kind: string;
    title: string;
    message: string;
    is_read: boolean;
    created_at: string;
  }[];
};

export type ExecutivePeriod = {
  preset: string;
  start: string;
  end: string;
  days: number;
  label: string;
  comparison_label: string;
  previous: {
    start: string;
    end: string;
    days: number;
  };
};

export type ExecutiveMetric = {
  current: string | number | null;
  previous: string | number | null;
  change?: string | number | null;
  change_pct?: number | null;
  change_pp?: number | null;
};

export type ExecutiveDurationMetric = {
  current_hours: number | null;
  previous_hours: number | null;
  change_hours: number | null;
  change_pct: number | null;
};

export type ExecutiveFilterState = {
  selected: {
    service: string | null;
    city: string | null;
  };
  services: {
    slug: string;
    title: string;
    category: string;
    category_label?: string;
  }[];
  cities: string[];
};

export type ExecutiveInsight = {
  id: string;
  severity: "positive" | "warning" | "critical" | "neutral";
  title: string;
  detail: string;
  rule: string;
  metric: string;
};

export type ExecutiveAtRiskItem = {
  id: string;
  reference: string;
  status: string;
  status_label: string;
  service: string;
  pickup_city: string;
  scheduled_date: string | null;
  created_at: string;
  reason: string;
};

export type ExecutiveAtRiskGroup = {
  count: number;
  items: ExecutiveAtRiskItem[];
};

export type ExecutiveRevenueService = {
  service: string;
  category: string;
  category_label: string;
  is_legacy?: boolean;
  revenue: string;
  share: number | null;
  invoices: number;
};

export type ExecutiveRevenueCategory = {
  category: string;
  category_label: string;
  is_legacy?: boolean;
  revenue: string;
  share: number | null;
  invoices: number;
};

export type ExecutiveRevenueCity = {
  city: string;
  revenue: string;
  share: number | null;
  invoices: number;
};

export type ExecutiveTrendPoint = {
  date: string;
  label: string;
  revenue: string;
  invoices: number;
};

export type ExecutiveInvoiceStatus = {
  count: number;
  total: string;
};

export type ExecutiveAgingBucket = {
  key: number;
  label: string;
  count: number;
  total: string;
};

export type ExecutiveFleetVehicle = {
  id: string;
  name: string;
  unit_number: string;
  category: string;
  availability: string;
  availability_label: string;
  active_jobs: number;
  completed_jobs: number;
};

export type ExecutiveDriverWorkload = {
  id: string;
  name: string;
  availability: string;
  availability_label: string;
  active_jobs: number;
  completed_jobs: number;
};

export type ExecutiveTopCustomer = {
  label: string;
  revenue: string;
  completed_jobs: number;
};

export type ExecutiveDashboard = {
  generated_at: string;
  currency: string;
  period: ExecutivePeriod;
  filters: ExecutiveFilterState;
  overview: {
    collected_revenue: ExecutiveMetric;
    completed_job_value: ExecutiveMetric;
    completed_jobs: ExecutiveMetric;
    requests: ExecutiveMetric;
    average_order_value: ExecutiveMetric;
    average_completed_job_value: ExecutiveMetric;
    conversion_rate: ExecutiveMetric;
    cancellation_rate: ExecutiveMetric;
    outstanding_receivables: ExecutiveMetric;
    active_jobs: number;
  };
  financial: {
    collected_revenue: ExecutiveMetric;
    paid_invoice_count: number;
    completed_job_value: ExecutiveMetric;
    completed_jobs_with_final_price: number;
    average_order_value: ExecutiveMetric;
    average_completed_job_value: ExecutiveMetric;
    accepted_quote_value: string;
    open_quote_value: string;
    estimated_open_pipeline_value: string;
    outstanding_receivables: ExecutiveMetric;
    outstanding: {
      total: string;
      count: number;
      overdue_total: string;
      overdue_count: number;
      as_of: string;
    };
    previous_outstanding: {
      total: string;
      count: number;
      overdue_total: string;
      overdue_count: number;
      as_of: string;
    };
    invoice_aging: ExecutiveAgingBucket[];
    invoice_status: Record<string, ExecutiveInvoiceStatus>;
    revenue_by_category: ExecutiveRevenueCategory[];
    revenue_by_service: ExecutiveRevenueService[];
    revenue_by_city: ExecutiveRevenueCity[];
    trend: {
      granularity: "day" | "week" | "month";
      points: ExecutiveTrendPoint[];
    };
  };
  operations: {
    requests_created: ExecutiveMetric;
    completed_jobs: ExecutiveMetric;
    cancelled_jobs: ExecutiveMetric;
    status_counts_period: Record<string, number>;
    status_counts_previous_period: Record<string, number>;
    status_pipeline: Record<string, number>;
    active_jobs: number;
    awaiting_review: number;
    awaiting_confirmation: number;
    awaiting_driver_assignment: number;
    conversion_rate: ExecutiveMetric;
    cancellation_rate: ExecutiveMetric;
    cycle_times: {
      request_to_confirmation: ExecutiveDurationMetric;
      confirmation_to_assignment: ExecutiveDurationMetric;
      request_to_completion: ExecutiveDurationMetric;
    };
    bottlenecks: {
      key: string;
      label: string;
      count: number;
    }[];
    at_risk: {
      overdue_scheduled: ExecutiveAtRiskGroup;
      unassigned_over_24h: ExecutiveAtRiskGroup;
      review_over_24h: ExecutiveAtRiskGroup;
      total: number;
    };
  };
  fleet: {
    total_active: number;
    availability: Record<string, number>;
    availability_scope: "company_wide";
    availability_note: string;
    utilization_rate: number | null;
    jobs_completed_in_period: number;
    completed_jobs_with_vehicle: number;
    categories: {
      name: string;
      total: number;
      available: number;
      on_job: number;
    }[];
    vehicles: ExecutiveFleetVehicle[];
  };
  drivers: {
    active_drivers: number;
    availability: Record<string, number>;
    availability_scope: "company_wide";
    availability_note: string;
    utilization_rate: number | null;
    jobs_completed_in_period: number;
    completed_jobs_with_driver: number;
    workload: ExecutiveDriverWorkload[];
  };
  customers: {
    total_profiles: number;
    active_in_period: number;
    new_in_period: number;
    returning_in_period: number;
    returning_rate: number | null;
    retention_rate: number | null;
    repeat_booking_rate: number | null;
    top_customers: ExecutiveTopCustomer[];
    demand_by_city: {
      city: string;
      requests: number;
    }[];
    requests_without_customer: number;
  };
  insights: ExecutiveInsight[];
  alerts: ExecutiveInsight[];
  data_quality: {
    revenue_source: string;
    completed_job_value_source: string;
    receivables_source: string;
    invoice_aging_basis: string;
    as_of: string;
    coverage: {
      completed_jobs: number;
      completed_jobs_with_final_price: number;
      completed_jobs_with_invoice: number;
      invoice_coverage_pct: number | null;
      requests_with_customer_pct: number | null;
      paid_invoices_missing_paid_date: number;
      paid_invoices_missing_paid_date_value: string;
    };
    warnings: {
      code: string;
      message: string;
    }[];
    unavailable: {
      metric: string;
      reason: string;
    }[];
  };
};

export type ExecutiveReportRow = {
  id: string;
  reference: string;
  created_at: string;
  scheduled_date: string | null;
  completed_at: string | null;
  status: string;
  service: string;
  category: string;
  category_label: string;
  pickup_city: string;
  final_price: string | null;
  currency: string;
  paid_total: string;
  outstanding_total: string;
  invoice_state: "paid" | "partially_paid" | "outstanding" | "unbilled";
};

export type ExecutiveReportPage = Paginated<ExecutiveReportRow> & {
  period: ExecutivePeriod;
  filters: {
    selected: {
      service: string | null;
      city: string | null;
    };
    basis: "created" | "completed";
    status: string;
  };
};
