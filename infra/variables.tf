variable "endpoint" {
  type = string

  validation {
    condition     = contains(["http://floci:4566", "http://localhost:4566", "http://127.0.0.1:4566"], var.endpoint)
    error_message = "Only the local Floci endpoint is allowed."
  }
}

variable "region" {
  type = string
}

variable "bucket_name" {
  type = string
}

variable "queue_name" {
  type = string
}
