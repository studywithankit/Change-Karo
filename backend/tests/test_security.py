from app.core.security import (
    is_valid_job_id,
    safe_download_name,
    secure_filename,
    validate_upload,
)


def test_validate_upload_accepts_real_pdf() -> None:
    extension = validate_upload("a.pdf", b"%PDF-1.7\n", 100, {".pdf"})
    assert extension == ".pdf"


def test_validate_upload_rejects_wrong_magic() -> None:
    try:
        validate_upload("fake.pdf", b"MZ\x90\x00", 100, {".pdf"})
    except ValueError as exc:
        assert "content" in str(exc).lower()
    else:
        raise AssertionError("Expected a magic-byte error")


def test_validate_upload_rejects_disallowed_extension() -> None:
    try:
        validate_upload("script.exe", b"MZ\x90\x00", 100, {".pdf"})
    except ValueError as exc:
        assert "unsupported" in str(exc).lower()
    else:
        raise AssertionError("Expected an extension error")


def test_validate_upload_rejects_oversize() -> None:
    try:
        validate_upload("big.pdf", b"%PDF-1.7", 10 * 1024 * 1024, {".pdf"}, max_bytes=1024)
    except ValueError as exc:
        assert "too large" in str(exc).lower()
    else:
        raise AssertionError("Expected a size error")


def test_job_id_validation_blocks_traversal() -> None:
    assert is_valid_job_id("a" * 32)
    assert not is_valid_job_id("../../etc/passwd")
    assert not is_valid_job_id("abc")


def test_secure_filename_hides_original_name() -> None:
    stored = secure_filename("my-private-document.pdf")
    assert stored.endswith(".pdf")
    assert "my-private-document" not in stored
    assert len(stored) == 36


def test_download_name_is_sanitised() -> None:
    assert safe_download_name("../../merged.pdf") == "merged.pdf"
