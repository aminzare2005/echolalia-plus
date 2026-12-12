"""Unit tests for HTML cleaning and Markdown conversion."""

from echolalia_plus.cleaner import clean_title, html_to_markdown


def test_clean_title_unescapes_entities():
    assert clean_title("  شب &amp; سکوت &#8211; شعر  ") == "شب & سکوت – شعر"


def test_strips_sing_block_and_media_tags():
    raw_html = """
    <p>می‌خواهمت<br/>چنان که شب خسته خواب را</p>
    <img src="https://echolalia.ir/pic.jpg" alt="pic" />
    <audio controls src="poem.mp3"></audio>
    <iframe src="https://example.com/embed"></iframe>
    <script>alert('x')</script>
    <style>.a{color:red}</style>
    <div class="sing-block">
        <h2>اکولالیا / نزار قبانی</h2>
        <pre>ترجمه: احمد پوری</pre>
    </div>
    """
    md, line_count = html_to_markdown(raw_html)
    assert "اکولالیا" not in md
    assert "احمد پوری" not in md
    assert "pic.jpg" not in md
    assert "poem.mp3" not in md
    assert "alert" not in md
    assert "می‌خواهمت  \nچنان که شب خسته خواب را" == md
    assert line_count == 2


def test_preserves_stanzas_links_and_formatting():
    raw_html = """
    <p></p>
    <p>&nbsp;</p>
    <h2>بخش اول</h2>
    <p>سطر اول <strong>تاکید</strong><br />سطر دوم <em>مورب</em></p>
    <blockquote><p>نقل‌قول <a href="https://echolalia.ir">لینک</a></p></blockquote>
    """
    md, line_count = html_to_markdown(raw_html)
    assert "## بخش اول" in md
    assert "سطر اول **تاکید**  \nسطر دوم *مورب*" in md
    assert "> نقل‌قول [لینک](https://echolalia.ir)" in md
    assert line_count == 4


def test_empty_input():
    assert html_to_markdown("") == ("", 0)
