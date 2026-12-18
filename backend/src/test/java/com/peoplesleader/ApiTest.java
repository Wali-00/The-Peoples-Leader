package com.peoplesleader;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Checks the whole API: create player, save, overwrite, list, load, delete. */
@SpringBootTest
@AutoConfigureMockMvc
class ApiTest {

    @Autowired MockMvc mvc;

    private static final String SAVE = """
        {"name":"Gram","chapter":1,"mission":%d,
         "player":{"x":1.5,"y":0,"z":-2,"rotY":3.14}}""";

    @Test
    void fullSaveLoadFlow() throws Exception {
        String body = mvc.perform(post("/api/players/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"Tanvir\",\"password\":\"secret1\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.username").value("tanvir"))
            .andReturn().getResponse().getContentAsString();
        String saves = "/api/players/" + JsonPath.read(body, "$.id") + "/saves";

        String saved = mvc.perform(post(saves).contentType(MediaType.APPLICATION_JSON)
                .content(SAVE.formatted(1)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Gram"))
            .andExpect(jsonPath("$.player.rotY").value(3.14))
            .andExpect(jsonPath("$.savedAt").isString())
            .andReturn().getResponse().getContentAsString();
        String saveId = JsonPath.read(saved, "$.id");

        // same name = overwrite, still one save
        mvc.perform(post(saves).contentType(MediaType.APPLICATION_JSON).content(SAVE.formatted(2)))
            .andExpect(jsonPath("$.mission").value(2));

        mvc.perform(get(saves))
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].mission").value(2));

        mvc.perform(get(saves + "/" + saveId)).andExpect(status().isOk());
        mvc.perform(delete(saves + "/" + saveId)).andExpect(status().isNoContent());
        mvc.perform(get(saves + "/" + saveId)).andExpect(status().isNotFound());
    }

    @Test
    void statusIsOk() throws Exception {
        mvc.perform(get("/api/status")).andExpect(jsonPath("$.status").value("ok"));
    }

    @Test
    void usernameIsUniqueAndPasswordIsChecked() throws Exception {
        mvc.perform(post("/api/players/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"wali\",\"password\":\"pass1234\"}"))
            .andExpect(status().isCreated());
        // same username again (any case) = taken
        mvc.perform(post("/api/players/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"WALI\",\"password\":\"other123\"}"))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/players/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"wali\",\"password\":\"wrong\"}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/players/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"Wali\",\"password\":\"pass1234\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.username").value("wali"))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void rejectsBadInput() throws Exception {
        mvc.perform(post("/api/players/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"a b\",\"password\":\"x\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/players/999")).andExpect(status().isNotFound());
    }

    @Test
    void allowsGameOrigin() throws Exception {
        mvc.perform(options("/api/players/login")
                .header("Origin", "http://localhost:5173")
                .header("Access-Control-Request-Method", "POST"))
            .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }
}
