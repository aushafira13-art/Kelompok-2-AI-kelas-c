export interface Opportunity {
  id: string;
  title: string;
  category: string;
  company_name: string;
  location: string;
  is_remote: boolean;
  field: string;
  payment_type: string;
  description: string;
  requirements: string;
  deadline: string;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
}

export interface Article {
  id: string;
  title: string;
  category: string;
  content: string;
  author_name: string;
}
