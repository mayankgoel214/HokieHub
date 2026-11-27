package edu.vt.hokiehub.identity;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class MemberServiceTest {

    @ParameterizedTest
    @CsvSource({
        "jane.doe@vt.edu, Jane D.",
        "jdoe23@vt.edu, Jdoe",
        "mary_ann_smith@vt.edu, Mary S.",
        "a1@vt.edu, A",
        "x.2@vt.edu, X",
        "123@vt.edu, 123"
    })
    void defaultNamesAreFirstNameAndInitial(String email, String expected) {
        assertThat(MemberService.defaultName(email)).isEqualTo(expected);
    }
}
