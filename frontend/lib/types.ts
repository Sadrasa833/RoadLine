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
  city: string;
  region: string;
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
  category: "towing" | "roadside" | "recovery" | "transport";
  summary: string;
  icon: string;
  hero_image: string | null;
  featured: boolean;
};

export type ProcessStep = {
  title: string;
  description: string;
};

export type ServiceDetail = ServiceSummary & {
  description: string;
  benefits: string[];
  process_steps: ProcessStep[];
  price_note: string;
  related_services: ServiceSummary[];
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
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number | null;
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
  role: "admin" | "dispatcher" | "editor";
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
  invoices?: unknown[];
  available_transitions?: { value: string; label: string }[];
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
