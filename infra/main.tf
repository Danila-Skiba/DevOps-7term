resource "aws_s3_bucket" "results" {
  bucket = var.bucket_name
  # Local lab results must be removed with the bucket during make destroy.
  force_destroy = true
}

resource "aws_sqs_queue" "jobs" {
  name                       = var.queue_name
  visibility_timeout_seconds = 300
}
