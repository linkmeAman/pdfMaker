import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app

@pytest.mark.asyncio
async def test_read_root():
    # ASGITransport is needed for async testing of FastAPI apps
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        response = await ac.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]

@pytest.mark.asyncio
async def test_convert_invalid_file_type():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        files = {'file': ('test.invalid', b'dummy content', 'application/octet-stream')}
        response = await ac.post("/convert", files=files)
    
    assert response.status_code == 400
    assert "Invalid file type detected" in response.json()["detail"]
