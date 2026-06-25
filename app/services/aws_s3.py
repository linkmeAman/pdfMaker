import boto3
from botocore.exceptions import NoCredentialsError, ClientError
from app.core.config import settings
from pathlib import Path

def get_s3_client():
    if not settings.S3_BUCKET_NAME:
        return None
        
    return boto3.client(
        's3',
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION
    )

def upload_file_to_s3(file_path: Path, object_name: str) -> str:
    """
    Upload a file to an S3 bucket and return a presigned URL.
    Returns None if S3 is not configured or upload fails.
    """
    s3_client = get_s3_client()
    if not s3_client:
        return None

    try:
        s3_client.upload_file(str(file_path), settings.S3_BUCKET_NAME, object_name)
        
        # Generate a presigned URL for the uploaded file (valid for 1 hour)
        url = s3_client.generate_presigned_url(
            'get_object',
            Params={'Bucket': settings.S3_BUCKET_NAME, 'Key': object_name},
            ExpiresIn=3600
        )
        return url
    except (NoCredentialsError, ClientError) as e:
        print(f"Error uploading to S3: {e}")
        return None
